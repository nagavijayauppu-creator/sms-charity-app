
import mongoose from "mongoose";
import Program from "../models/Program.js";
import User from "../models/User.js";
import ProgramCoordinator from "../models/ProgramCoordinator.js";
import ProgramBeneficiary from "../models/ProgramBeneficiary.js";
import ProgramActivity from "../models/ProgramActivity.js";
import DonationAllocation from "../models/DonationAllocation.js";
import { generateProgramId } from "../utils/generateProgramId.js";
import generateBeneficiaryId from "../utils/generateBeneficiaryId.js";
import generateAllocationId from "../utils/generateAllocationId.js";
import {
  activeAllocationTotal,
  lockDonationFunding,
} from "../utils/donationFunding.js";
import { programClosureDate } from "../utils/programClosureDate.js";
import { recordDashboardActivity } from "../utils/dashboardActivity.js";
import {
  removeUploadedFiles,
  
} from "../middleware/uploadMiddleware.js";
import uploadToCloudinary from "../utils/uploadToCloudinary.js";
import cloudinary from "../config/cloudinary.js";

const paymentMethods = ["cash", "upi", "bank_transfer", "cheque"];
const minimumAllocationPaise = 100;
const activityTitles = {
  under_verification: "Program is under verification",
  verified: "Program verified",
  funded: "Program funding confirmed",
  handover: "Beneficiary handover recorded",
  closed: "Program successfully closed",
};

function requireCondition(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function wholePaise(value, minimum = 1) {
  const amount = typeof value === "number" ? value : Number(text(value));
  const paise = Math.round(amount * 100);
  requireCondition(
    Number.isSafeInteger(paise) && paise >= minimum && paise / 100 === amount,
    `Enter an amount of at least ₹${minimum / 100} with up to two decimal places`,
  );
  return paise;
}

function parseDate(value, label) {
  const day = text(value);
  const date = new Date(day);
  requireCondition(
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === day,
    `Enter a valid ${label}`,
  );
  return date;
}

function readSetup(req) {
  try {
    const payload = req.is("multipart/form-data")
      ? JSON.parse(req.body.payload)
      : req.body;
    requireCondition(
      payload && typeof payload === "object" && !Array.isArray(payload),
      "Enter valid program details",
    );
    return payload;
  } catch {
    throw Object.assign(new Error("Enter valid program details"), {
      status: 400,
    });
  }
}

function programFields(input) {
  const programName = text(input.programName);
  const description = text(input.description);
  const location = text(input.location);
  requireCondition(
    programName && description && location,
    "Name, description and location are required",
  );
  const startDate = parseDate(input.startDate, "start date");
  const endDate = parseDate(input.endDate, "end date");
  requireCondition(
    endDate >= startDate,
    "End date cannot be before start date",
  );
  requireCondition(
    Array.isArray(input.objectives),
    "Objectives must be a list",
  );
  return {
    programName,
    description,
    location,
    startDate,
    endDate,
    objectives: input.objectives.map(text).filter(Boolean),
  };
}

function beneficiaryFields(input) {
  const fullName = text(input?.fullName);
  requireCondition(fullName, "Every beneficiary needs a name");
  const fields = ["gender", "phone", "address", "assistanceDetails"];
  const result = { fullName };
  for (const field of fields) result[field] = text(input[field]) || undefined;
  if (input.age !== undefined && input.age !== "" && input.age !== null) {
    const age = Number(input.age);
    requireCondition(
      Number.isInteger(age) && age > 0,
      "Enter a positive whole-number age",
    );
    result.age = age;
  } else {
    result.age = undefined;
  }
  return result;
}

async function saveAssignments(program, coordinatorIds, actor, session) {
  requireCondition(
    Array.isArray(coordinatorIds) &&
      coordinatorIds.length > 0 &&
      coordinatorIds.every((id) => mongoose.isObjectIdOrHexString(id)),
    "Choose at least one valid coordinator",
  );
  const ids = [...new Set(coordinatorIds)];
  const activeCount = await User.countDocuments({
    _id: { $in: ids },
    status: "active",
  }).session(session);
  requireCondition(
    activeCount === ids.length,
    "Every selected coordinator must be an active user",
  );
  await ProgramCoordinator.updateMany(
    { program: program._id, coordinator: { $nin: ids }, status: "active" },
    { $set: { status: "inactive" } },
    { session },
  );
  for (const coordinator of ids) {
    await ProgramCoordinator.updateOne(
      { program: program._id, coordinator },
      { $set: { status: "active" }, $setOnInsert: { assignedBy: actor } },
      { upsert: true, session },
    );
  }
}

async function saveBeneficiaries(program, inputs, actor, session) {
  requireCondition(
    Array.isArray(inputs) && inputs.length > 0,
    "Add at least one beneficiary",
  );
  const existing = await ProgramBeneficiary.find({
    program: program._id,
    status: "active",
  }).session(session);
  const canChangeRoster = program.workflowState === "under_verification";
  requireCondition(
    canChangeRoster || inputs.length === existing.length,
    "Beneficiaries cannot be added or removed after verification",
    409,
  );
  const retained = new Set();
  for (const input of inputs) {
    const fields = beneficiaryFields(input);
    if (input.beneficiaryId) {
      const beneficiary = existing.find(
        (item) => item.beneficiaryId === input.beneficiaryId,
      );
      requireCondition(
        beneficiary && !retained.has(beneficiary.beneficiaryId),
        "Invalid or duplicate beneficiary",
      );
      retained.add(beneficiary.beneficiaryId);
      beneficiary.set(fields);
      await beneficiary.save({ session });
    } else {
      requireCondition(
        canChangeRoster,
        "Beneficiaries cannot be added after verification",
        409,
      );
      const beneficiaryId = await generateBeneficiaryId(session);
      await new ProgramBeneficiary({
        ...fields,
        beneficiaryId,
        program: program._id,
        addedBy: actor,
      }).save({ session });
    }
  }
  for (const beneficiary of existing) {
    if (retained.has(beneficiary.beneficiaryId)) continue;
    beneficiary.status = "archived";
    await beneficiary.save({ session });
  }
}

async function totalDisbursed(program, session) {
  const handovers = await ProgramBeneficiary.find({
    program: program._id,
    "handover.amount": { $exists: true },
  })
    .select("handover.amount")
    .session(session)
    .lean();
  return handovers.reduce(
    (sum, row) => sum + wholePaise(row.handover.amount),
    0,
  );
}

async function updateBudget(program, input, session) {
  if (input === undefined) return;
  requireCondition(
    typeof input === "string" || typeof input === "number",
    "Enter a valid budget",
  );
  const amount = wholePaise(input, 0);
  const committed = wholePaise(program.allocatedAmount, 0);
  const spent = program.isNew ? 0 : await totalDisbursed(program, session);
  requireCondition(
    amount >= Math.max(committed, spent),
    "The budget cannot be lower than funds already allocated or handed over",
    409,
  );
  program.budget = amount / 100;
  if (program.workflowState === "verified")
    program.verificationBudgetApplied = true;
}

async function addActivity(
  program,
  event,
  actor,
  session,
  description = activityTitles[event],
  coordinator,
) {
  const activity = await new ProgramActivity({
    program: program._id,
    event,
    activityName: activityTitles[event],
    description,
    coordinator,
    activityDate: new Date(),
    location: program.location,
    status: "completed",
    createdBy: actor,
  }).save({ session });
  await recordDashboardActivity(
    {
      type: `program.${event}`,
      recordId: program.programId,
      name: program.programName,
      actor,
      occurredAt: activity.activityDate,
    },
    session,
  );
  return activity;
}

async function findWorkflow(programId, session) {
  const program = await Program.findOne({
    programId,
    workflowState: { $exists: true },
  })
    .select("+workflowRevision")
    .session(session);

  requireCondition(program, "Program workflow not found", 404);
  return program;
}

function sendError(res, error) {
  if (
    error.status ||
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(error.status || 400).json({ message: error.message });
  }
  if (error.code === 11000) {
    return res
      .status(409)
      .json({
        message:
          "A conflicting program update was saved. Reload and try again.",
      });
  }
  console.error("Program workflow:", error);
  return res
    .status(500)
    .json({ message: "Unable to save or load the program workflow" });
}

function mediaCaption(input) {
  requireCondition(
    input && typeof input === "object" && !Array.isArray(input),
    "Enter valid media captions",
  );
  const title = text(input.title);
  const description = text(input.description);
  requireCondition(
    title.length <= 120 && description.length <= 500,
    "Media titles can be up to 120 characters and descriptions up to 500",
  );
  return { title, description };
}

async function newMedia(files, captions) {
  requireCondition(
    captions === undefined ||
      (Array.isArray(captions) && captions.length === files.length),
    "Provide one caption entry per file",
  );

  const prepared = files.map((file, index) => ({
    ...mediaCaption(captions?.[index] ?? {}),
    fileName: Buffer.from(file.originalname, "latin1").toString("utf8"),
    mimeType: file.mimetype,
    resourceType: file.mimetype.startsWith("video/") ? "video" : "image",
  }));

  const uploaded = [];

  try {
    for (let index = 0; index < files.length; index++) {
      const result = await uploadToCloudinary(
        files[index].path,
        prepared[index].resourceType,
      );

      uploaded.push({
        ...prepared[index],
        fileUrl: result.url,
        cloudinaryPublicId: result.publicId,
        resourceType: result.resourceType,
        fileSize: result.bytes,
      });
    }

    return uploaded;
  } catch (error) {
    await Promise.all(
      uploaded.map((file) =>
        cloudinary.uploader.destroy(file.cloudinaryPublicId, {
          resource_type: file.resourceType,
        }),
      ),
    );

    throw error;
  }
}

function mediaMetadata({
  _id,
  fileName,
  fileUrl,
  resourceType,
  mimeType,
  fileSize,
  title,
  description,
}) {
  return {
    _id,
    fileName,
    fileUrl,
    resourceType,
    mimeType,
    fileSize,
    title,
    description,
  };
}

export async function saveProgramSetup(req, res) {
  const files = req.files ?? [];
  const { programId } = req.params;
  const actor = req.user._id;
  let requestId;
  let fileChanges;
  try {
    const input = readSetup(req);
    requestId = text(input.requestId);
    if (!programId)
      requireCondition(
        /^[a-f\d-]{36}$/i.test(requestId),
        "A creation request ID is required",
      );
    requireCondition(
      input.allocations === undefined ||
        (Array.isArray(input.allocations) && input.allocations.length === 0),
      "Enter a program budget directly instead of adding allocations",
    );

    const result = await mongoose.connection.transaction(async (session) => {
      if (!programId) {
        const existing = await Program.findOne({
          creationRequestId: requestId,
          createdBy: actor,
        }).session(session);
        if (existing)
          return { programId: existing.programId, usedUploads: false };
      }
      const fields = programFields(input);
      const program = programId
        ? await findWorkflow(programId, session)
        : new Program({
            programId: await generateProgramId(session),
            creationRequestId: requestId,
            createdBy: actor,
            budget: 0,
            workflowState: "under_verification",
          });
      requireCondition(
        program.status !== "archived" && program.workflowState !== "closed",
        "This program is read-only",
        409,
      );
      if (programId) {
        requireCondition(
          input.expectedRevision === program.workflowRevision,
          "This program has changed. Reload before saving.",
          409,
        );
      }
      program.set(fields);
      await updateBudget(program, input.budget, session);
      await saveAssignments(program, input.coordinatorIds, actor, session);
      await saveBeneficiaries(program, input.beneficiaries, actor, session);
      if (input.discardPendingAllocations === true)
        program.pendingAllocations = [];
      requireCondition(
        input.removeMediaIds === undefined ||
          Array.isArray(input.removeMediaIds),
        "Enter valid media changes",
      );
      const removeIds = new Set(input.removeMediaIds);
      const removed = program.media.filter((file) =>
        removeIds.has(String(file._id)),
      );
      requireCondition(
        input.mediaEdits === undefined || Array.isArray(input.mediaEdits),
        "Enter valid media changes",
      );
      for (const edit of input.mediaEdits ?? []) {
        const file = program.media.id(edit?._id);
        requireCondition(file, "Media does not belong to this program");
        file.set(mediaCaption(edit));
      }
      for (const file of removed) program.media.pull(file._id);
      program.media.push(...(await newMedia(files, input.mediaCaptions)));
      program.$inc("workflowRevision", 1);
      await program.save({ session });
      if (!programId)
        await addActivity(program, "under_verification", actor, session);
      return {
        programId: program.programId,
        usedUploads: true,
        removedMedia: removed.map((file) => ({
          publicId: file.cloudinaryPublicId,
          resourceType: file.resourceType,
        })),
      };
    });
    fileChanges = result;
    return res
      .status(programId || !result.usedUploads ? 200 : 201)
      .json({ programId: result.programId });
  } catch (error) {
    if (!programId && requestId && error.code === 11000) {
      try {
        const existing = await Program.findOne({
          creationRequestId: requestId,
          createdBy: actor,
        });
        if (existing) return res.json({ programId: existing.programId });
      } catch (lookupError) {
        return sendError(res, lookupError);
      }
    }
    return sendError(res, error);
  } finally {
  await removeUploadedFiles(files.map((file) => file.path));

  if (fileChanges?.usedUploads && fileChanges.removedMedia?.length) {
    await Promise.allSettled(
      fileChanges.removedMedia.map((file) =>
        cloudinary.uploader.destroy(file.publicId, {
          resource_type: file.resourceType,
        })
      )
    );
  }
}
}

export async function getProgramWorkflow(req, res) {
  try {
    const program = await findWorkflow(req.params.programId);
    await program.populate(
      "pendingAllocations.donation",
      "amount purpose status",
    );
    const filter = { program: program._id };
    const [assignments, beneficiaries, activities, allocations] =
      await Promise.all([
        ProgramCoordinator.find({ ...filter, status: "active" })
          .populate("coordinator", "fullName status")
          .lean(),
        ProgramBeneficiary.find({ ...filter, status: "active" })
          .populate("verification.coordinator handover.coordinator", "fullName")
          .lean(),
        ProgramActivity.find(filter)
          .populate("createdBy", "fullName")
          .sort({ activityDate: -1, _id: -1 })
          .lean(),
        DonationAllocation.find({ ...filter, status: "active" })
          .populate("donation", "amount purpose")
          .lean(),
      ]);
    const media = program.media.map(mediaMetadata);
    const details = program.toObject();
    delete details.media;
    return res.json({
      program: details,
      media,
      assignments,
      beneficiaries,
      activities,
      allocations,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

export async function appendWorkflowMedia(req, res) {
  const files = req.files ?? [];
  let saved = false;
  try {
    requireCondition(files.length > 0, "Select at least one image or video");
    let captions;
    if (req.body?.mediaCaptions !== undefined) {
      try {
        captions = JSON.parse(req.body.mediaCaptions);
      } catch {
        requireCondition(false, "Enter valid media captions");
      }
    }
    const result = await mongoose.connection.transaction(async (session) => {
      const program = await findWorkflow(req.params.programId, session);
      requireCondition(
        program.status !== "archived" && program.workflowState !== "closed",
        "This program is read-only",
        409,
      );
      requireCondition(
        req.body?.expectedRevision === String(program.workflowRevision),
        "This program has changed. Reload before uploading.",
        409,
      );

      const uploadedMedia = await newMedia(files, captions);
      const attachments = uploadedMedia.map((file) =>
        program.media.create(file),
      );
      program.media.push(...attachments);
      program.$inc("workflowRevision", 1);
      await program.save({ session });
      return {
        media: attachments.map(mediaMetadata),
        workflowRevision: program.workflowRevision,
      };
    });
    saved = true;
    return res.status(201).json(result);
  } catch (error) {
    return sendError(res, error);
  } finally {
  await removeUploadedFiles(files.map((file) => file.path));
}
}

export async function downloadWorkflowMedia(req, res) {
  try {
    const program = await findWorkflow(req.params.programId);
    const file = program.media.id(req.params.mediaId);

    requireCondition(file, "Program media not found", 404);
    requireCondition(file.fileUrl, "Media URL not found", 404);

    return res.redirect(file.fileUrl);
  } catch (error) {
    return sendError(res, error);
  }
}

async function assignedCoordinator(program, coordinatorId, session) {
  requireCondition(
    mongoose.isObjectIdOrHexString(coordinatorId),
    "Choose a valid assigned coordinator",
  );
  const assignment = await ProgramCoordinator.findOne({
    program: program._id,
    coordinator: coordinatorId,
    status: "active",
  })
    .session(session)
    .populate("coordinator", "status");
  requireCondition(
    assignment?.coordinator?.status === "active",
    "Choose an active assigned coordinator",
  );
}

async function verify(program, input, actor, session) {
  requireCondition(
    program.workflowState === "under_verification",
    "This program is no longer under verification",
    409,
  );
  const beneficiaries = await ProgramBeneficiary.find({
    program: program._id,
    status: "active",
  }).session(session);
  requireCondition(
    Array.isArray(input.results) &&
      input.results.length === beneficiaries.length &&
      beneficiaries.length,
    "Record a verification result for every beneficiary",
  );
  const results = new Map(
    input.results.map((result) => [result?.beneficiaryId, result]),
  );
  let approvedTotal = 0;
  for (const beneficiary of beneficiaries) {
    const result = results.get(beneficiary.beneficiaryId);
    requireCondition(
      ["approved", "rejected"].includes(result?.outcome),
      "Select an outcome for each beneficiary",
    );
    await assignedCoordinator(program, result.coordinatorId, session);
    const amount =
      result.outcome === "approved"
        ? wholePaise(result.amount, minimumAllocationPaise)
        : 0;
    approvedTotal += amount;
    requireCondition(
      Number.isSafeInteger(approvedTotal),
      "Approved beneficiary total is too large",
    );
    beneficiary.verification = {
      outcome: result.outcome,
      approvedAmount: amount / 100,
      coordinator: result.coordinatorId,
      notes: text(result.notes),
      recordedBy: actor,
      recordedAt: new Date(),
    };
    await beneficiary.save({ session });
  }
  program.budget = Math.max(wholePaise(program.budget, 0), approvedTotal) / 100;
  program.verificationBudgetApplied = true;
  program.workflowState = "verified";
  program.status = "active";
  await addActivity(
    program,
    "verified",
    actor,
    session,
    `Approved beneficiary amounts: ₹${approvedTotal / 100}`,
  );
}

async function fund(program, _input, actor, session) {
  requireCondition(
    program.workflowState === "verified",
    "Verify the program before confirming funding",
    409,
  );
  requireCondition(
    program.pendingAllocations.length,
    "There are no pending allocations to confirm",
    409,
  );
  const proposedTotal = program.pendingAllocations.reduce(
    (sum, row) => sum + wholePaise(row.allocatedAmount),
    0,
  );
  const committed = Math.round(
    (await activeAllocationTotal({ program: program._id }, session)) * 100,
  );
  requireCondition(
    proposedTotal + committed <= wholePaise(program.budget, 0),
    "Pending allocations exceed the remaining budget",
    409,
  );
  for (const row of [...program.pendingAllocations].sort((a, b) =>
    String(a.donation).localeCompare(String(b.donation)),
  )) {
    const donation = await lockDonationFunding(row.donation, session);
    requireCondition(
      donation?.status === "active",
      "A pending donation is no longer active",
      409,
    );
    const used = await activeAllocationTotal(
      { donation: donation._id },
      session,
    );
    requireCondition(
      Math.round(used * 100) + wholePaise(row.allocatedAmount) <=
        Math.round(donation.amount * 100),
      `Donation for ${donation.purpose || "this allocation"} has insufficient funds`,
      409,
    );
    const allocationId = await generateAllocationId(session);
    await new DonationAllocation({
      allocationId,
      program: program._id,
      donation: donation._id,
      allocatedAmount: row.allocatedAmount,
      allocatedBy: actor,
    }).save({ session });
  }
  program.allocatedAmount = (committed + proposedTotal) / 100;
  program.pendingAllocations = [];
  await addActivity(
    program,
    "funded",
    actor,
    session,
    `Funds confirmed: ₹${proposedTotal / 100}`,
  );
}

async function handover(program, input, actor, session) {
  requireCondition(
    program.workflowState === "verified",
    "Verify the program before recording a handover",
    409,
  );
  const beneficiary = await ProgramBeneficiary.findOne({
    program: program._id,
    beneficiaryId: text(input.beneficiaryId),
    status: "active",
  }).session(session);
  requireCondition(
    beneficiary?.verification?.outcome === "approved",
    "An approved beneficiary is required",
    409,
  );
  requireCondition(
    !beneficiary.handover,
    "A handover is already recorded for this beneficiary",
    409,
  );
  await assignedCoordinator(program, input.coordinatorId, session);
  requireCondition(
    paymentMethods.includes(input.method),
    "Select a payment method",
  );
  const handedOverAt = parseDate(input.handedOverAt, "handover date");
  const amount = beneficiary.verification.approvedAmount;
  const spent = await totalDisbursed(program, session);
  requireCondition(
    spent + wholePaise(amount) <= wholePaise(program.budget, 0),
    "The remaining program budget is too low for this handover",
    409,
  );
  beneficiary.handover = {
    amount,
    coordinator: input.coordinatorId,
    handedOverAt,
    method: input.method,
    reference: text(input.reference),
    recordedBy: actor,
    recordedAt: new Date(),
  };
  await beneficiary.save({ session });
  await addActivity(
    program,
    "handover",
    actor,
    session,
    `${beneficiary.fullName}: ₹${amount}`,
    input.coordinatorId,
  );
}

async function close(program, _input, actor, session) {
  requireCondition(
    program.workflowState === "verified",
    "Only a verified program can be closed",
    409,
  );
  requireCondition(
    !program.pendingAllocations.length,
    "Confirm or remove pending allocations before closing",
    409,
  );
  const outstanding = await ProgramBeneficiary.exists({
    program: program._id,
    "verification.outcome": "approved",
    handover: { $exists: false },
  }).session(session);
  requireCondition(
    !outstanding,
    "Record all approved beneficiary handovers before closing the program",
    409,
  );
  program.workflowState = "closed";
  program.status = "completed";
  const activity = await addActivity(program, "closed", actor, session);
  program.endDate = programClosureDate(activity.activityDate);
}

const actions = new Map(Object.entries({ verify, fund, handover, close }));

export async function changeProgramWorkflow(req, res) {
  try {
    const action = actions.get(req.params.action);
    requireCondition(action, "Program action not found", 404);
    await mongoose.connection.transaction(async (session) => {
      const program = await findWorkflow(req.params.programId, session);
      requireCondition(
        program.status !== "archived",
        "Restore this program before making changes",
        409,
      );
      requireCondition(
        req.body?.expectedRevision === program.workflowRevision,
        "This program has changed. Reload before saving.",
        409,
      );
      await action(program, req.body ?? {}, req.user._id, session);
      // Serialize actions that change subsidiaries without otherwise changing the program.
      program.$inc("workflowRevision", 1);
      await program.save({ session });
    });
    return res.json({ programId: req.params.programId });
  } catch (error) {
    return sendError(res, error);
  }
}
