import { useEffect, useState } from "react";
import { Alert, Badge, Button, Form, Spinner } from "react-bootstrap";
import { FaCheck, FaCoins, FaRegClock, FaRupeeSign, FaWallet } from "react-icons/fa";
import { Link } from "react-router-dom";
import ConfirmationModal from "../../../components/shared/Modal/ConfirmationModal";
import StatsCards from "../../../components/shared/StatsCards/StatsCards";
import { getProgramWorkflow, runProgramAction, uploadProgramMedia } from "../../../services/programService";
import ProgramMediaGallery from "./ProgramMediaGallery";
import ProgramMediaInput from "./ProgramMediaInput";
import { formatProgramAmount, programError, workflowLabels } from "./programWorkflowUi";
import "./ProgramWorkflow.css";

const programsPath = "/dashboard/programs";
const paymentMethods = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer", cheque: "Cheque" };
const shortDate = (date) => new Date(date).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
const activityDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Kolkata",
});
const completedEvents = new Set(["verified", "funded", "handover", "closed"]);

function ActivityHistory({ activities }) {
  return (
    <section className="program-workflow-section" aria-labelledby="workflow-history">
      <h2 id="workflow-history">Activity history</h2>
      {activities.length === 0 ? <p className="mb-0">No activity recorded yet.</p> : (
        <ol className="program-activity-timeline" role="list">
          {activities.map((activity) => {
            const completed = completedEvents.has(activity.event);
            const Icon = completed ? FaCheck : FaRegClock;
            return (
              <li key={activity._id} className="program-activity-item">
                <span className={`program-activity-icon${completed ? " is-complete" : ""}`} aria-hidden="true">
                  <Icon />
                </span>
                <div className="program-activity-entry">
                  <h3>{activity.activityName}</h3>
                  <p className="program-activity-meta">
                    <time dateTime={activity.activityDate}>{activityDate.format(new Date(activity.activityDate))}</time>
                    <span className="program-activity-by">{activity.createdBy?.fullName || "Admin"}</span>
                  </p>
                  {activity.description && activity.description !== activity.activityName && (
                    <p className="program-activity-description">{activity.description}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function CoordinatorSelect({ id, coordinators, value, onChange }) {
  return (
    <Form.Group controlId={id}>
      <Form.Label>Coordinator</Form.Label>
      <Form.Select required value={value ?? ""} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose assigned coordinator</option>
        {coordinators.map((coordinator) => <option key={coordinator._id} value={coordinator._id}>{coordinator.fullName}</option>)}
      </Form.Select>
    </Form.Group>
  );
}

function VerificationForm({ beneficiaries, coordinators, saving, onSubmit }) {
  const [results, setResults] = useState({});
  const setField = (id, field, value) => setResults((current) => ({
    ...current, [id]: { ...current[id], [field]: value },
  }));

  return (
    <Form onSubmit={(event) => {
      event.preventDefault();
      onSubmit("verify", { results: beneficiaries.map(({ beneficiaryId }) => ({ ...results[beneficiaryId], beneficiaryId })) });
    }}>
      <fieldset disabled={saving} className="program-workflow">
        {beneficiaries.map(({ beneficiaryId, fullName }) => {
          const result = results[beneficiaryId] ?? {};
          return (
            <fieldset className="program-workflow-record" key={beneficiaryId}>
              <legend>{fullName}</legend>
              <div className="program-workflow-grid">
                <CoordinatorSelect id={`verify-coordinator-${beneficiaryId}`} coordinators={coordinators}
                  value={result.coordinatorId} onChange={(value) => setField(beneficiaryId, "coordinatorId", value)} />
                <Form.Group controlId={`verify-outcome-${beneficiaryId}`}>
                  <Form.Label>Verification outcome</Form.Label>
                  <Form.Select required value={result.outcome ?? ""} onChange={(event) => setField(beneficiaryId, "outcome", event.target.value)}>
                    <option value="">Choose outcome</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </Form.Select>
                </Form.Group>
                {result.outcome === "approved" && (
                  <Form.Group controlId={`verify-amount-${beneficiaryId}`}>
                    <Form.Label>Approved amount (₹)</Form.Label>
                    <Form.Control type="number" min="1" step="0.01" required
                      value={result.amount ?? ""} onChange={(event) => setField(beneficiaryId, "amount", event.target.value)} />
                  </Form.Group>
                )}
                <Form.Group controlId={`verify-notes-${beneficiaryId}`}>
                  <Form.Label>Verification notes</Form.Label>
                  <Form.Control as="textarea" value={result.notes ?? ""}
                    onChange={(event) => setField(beneficiaryId, "notes", event.target.value)} />
                </Form.Group>
              </div>
            </fieldset>
          );
        })}
        <div><Button type="submit">Verify program</Button></div>
      </fieldset>
    </Form>
  );
}

function HandoverForm({ beneficiary, coordinators, saving, onSubmit }) {
  const [form, setForm] = useState({ coordinatorId: "", method: "", handedOverAt: "", reference: "" });
  const change = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  return (
    <Form onSubmit={(event) => {
      event.preventDefault();
      onSubmit("handover", { ...form, beneficiaryId: beneficiary.beneficiaryId });
    }}>
      <fieldset disabled={saving} className="program-workflow">
        <div className="program-workflow-grid">
          <CoordinatorSelect id={`handover-coordinator-${beneficiary.beneficiaryId}`} coordinators={coordinators}
            value={form.coordinatorId} onChange={(value) => change("coordinatorId", value)} />
          <Form.Group controlId={`handover-date-${beneficiary.beneficiaryId}`}>
            <Form.Label>Handover date</Form.Label>
            <Form.Control type="date" required value={form.handedOverAt} onChange={(event) => change("handedOverAt", event.target.value)} />
          </Form.Group>
          <Form.Group controlId={`handover-method-${beneficiary.beneficiaryId}`}>
            <Form.Label>Payment method</Form.Label>
            <Form.Select required value={form.method} onChange={(event) => change("method", event.target.value)}>
              <option value="">Choose payment method</option>
              {Object.entries(paymentMethods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group controlId={`handover-reference-${beneficiary.beneficiaryId}`}>
            <Form.Label>Payment reference</Form.Label>
            <Form.Control value={form.reference} onChange={(event) => change("reference", event.target.value)} />
          </Form.Group>
        </div>
        <div><Button type="submit">Record ${formatProgramAmount(beneficiary.verification.approvedAmount)} handover</Button></div>
      </fieldset>
    </Form>
  );
}

const confirmations = {
  fund: { title: "Confirm program funding", message: "Commit all pending allocations from the selected donations?", action: "Confirm funding" },
  close: { title: "Close program", message: "Close this program? Its workflow will become read-only.", action: "Close program" },
};

export default function ProgramWorkflowDetails({ programId }) {
  const [details, setDetails] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [mediaFiles, setMediaFiles] = useState([]);
  const [mediaError, setMediaError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [mediaMessage, setMediaMessage] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [loadCount, setLoadCount] = useState(0);

  useEffect(() => {
    let ignore = false;
    getProgramWorkflow(programId).then((result) => {
      if (!ignore) setDetails(result);
    }).catch((failure) => {
      if (!ignore) setError(programError(failure, "Could not load the program workflow."));
    });
    return () => { ignore = true; };
  }, [programId, loadCount]);

  async function submit(action, input = {}) {
    if (saving || uploading) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await runProgramAction(programId, action, { ...input, expectedRevision: details.program.workflowRevision });
      setDetails(null);
      setLoadCount((count) => count + 1);
      setMessage({
        verify: "Program verified. The budget covers the approved amounts.", fund: "Funding confirmed.",
        handover: "Beneficiary handover recorded.", close: "Program closed.",
      }[action]);
    } catch (failure) {
      setError(programError(failure, "Could not update the program."));
    } finally {
      setSaving(false);
    }
  }

  async function uploadMedia(event) {
    event.preventDefault();
    if (uploading || saving || !mediaFiles.length) return;
    const form = event.currentTarget;
    setUploading(true);
    setMediaError("");
    setMediaMessage("");
    try {
      const uploaded = await uploadProgramMedia(programId, mediaFiles, details.program.workflowRevision);
      setDetails((current) => ({
        ...current,
        program: { ...current.program, workflowRevision: uploaded.workflowRevision },
        media: [...current.media, ...uploaded.media],
      }));
      form.reset();
      setMediaFiles([]);
      setMediaMessage(uploaded.media.length === 1 ? "1 file uploaded." : `${uploaded.media.length} files uploaded.`);
    } catch (failure) {
      setMediaError(programError(failure, "Could not upload the files."));
    } finally {
      setUploading(false);
    }
  }

  if (!details) {
    return (
      <div className="program-workflow">
        <Link to={programsPath}>← Back to programs</Link>
        {error ? <Alert variant="danger">{error} <Button variant="link" onClick={() => {
          setError("");
          setLoadCount((count) => count + 1);
        }}>Retry</Button></Alert> : (
          <p role="status"><Spinner as="span" size="sm" aria-hidden="true" /> Loading program workflow…</p>
        )}
      </div>
    );
  }

  const { program, assignments, beneficiaries, activities, media, allocations } = details;
  const { workflowState, pendingAllocations } = program;
  const readOnly = workflowState === "closed" || program.status === "archived";
  const canVerify = workflowState === "under_verification" && !readOnly;
  const isVerified = workflowState === "verified" && !readOnly;
  const coordinators = assignments.map((assignment) => assignment.coordinator).filter(Boolean);
  const activeCoordinators = coordinators.filter((coordinator) => coordinator.status === "active");
  const disbursed = beneficiaries.reduce((sum, beneficiary) => sum + (beneficiary.handover?.amount ?? 0), 0);
  const remainingBudget = Math.round((program.budget - disbursed) * 100) / 100;
  const hasAllocations = pendingAllocations.length > 0 || allocations.length > 0;
  const outstanding = beneficiaries.filter((beneficiary) => beneficiary.verification?.outcome === "approved" && !beneficiary.handover);
  const confirmation = confirmations[pendingAction];

  return (
    <div className="program-workflow">
      <header>
        <Link to={programsPath}>← Back to programs</Link>
        <div className="program-workflow-header">
          <div>
            <div className="program-workflow-title">
              <h1>{program.programName}</h1>
              <Badge bg="primary">{program.status === "archived" ? "Archived" : workflowLabels[workflowState]}</Badge>
            </div>
            <p className="mb-0">{program.programId} · {program.location} · {shortDate(program.startDate)} to {shortDate(program.endDate)}</p>
          </div>
          {!readOnly && <Link className="btn btn-outline-primary" to={`${programsPath}/${programId}/edit`}>Edit program setup</Link>}
        </div>
      </header>
      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success" role="status">{message}</Alert>}
      <section className="program-workflow-section" aria-labelledby="workflow-overview">
        <h2 id="workflow-overview">Overview</h2>
        <p>{program.description}</p>
        {program.objectives.length > 0 && <div><h3>Objectives</h3><ul>{program.objectives.map((objective, index) => <li key={index}>{objective}</li>)}</ul></div>}
        <StatsCards label="Program budget statistics" items={[
          { label: "Program budget", value: formatProgramAmount(program.budget), icon: FaWallet, tone: "violet" },
          { label: "Amount disbursed", value: formatProgramAmount(disbursed), icon: FaCoins, tone: "amber" },
          { label: "Remaining budget", value: formatProgramAmount(remainingBudget), icon: FaRupeeSign, tone: "green" },
        ]} />
        <p className="mb-0"><strong>Coordinators</strong> {coordinators.map((coordinator) => coordinator.fullName).join(", ") || "None"}</p>
      </section>

      <section className="program-workflow-section" aria-labelledby="workflow-beneficiaries">
        <h2 id="workflow-beneficiaries">{canVerify ? "Record beneficiary verification" : "Beneficiaries and handovers"}</h2>
        {canVerify ? (
          <VerificationForm beneficiaries={beneficiaries} coordinators={activeCoordinators} saving={saving || uploading} onSubmit={submit} />
        ) : beneficiaries.map((beneficiary) => (
          <article className="program-workflow-record" key={beneficiary.beneficiaryId}>
            <h3>{beneficiary.fullName}</h3>
            <p className="mb-0">{beneficiary.beneficiaryId} · {beneficiary.verification?.outcome === "approved"
              ? `Approved for ${formatProgramAmount(beneficiary.verification.approvedAmount)}` : "Rejected"}</p>
            {beneficiary.verification?.coordinator && <p className="mb-0">Verified by {beneficiary.verification.coordinator.fullName}</p>}
            {beneficiary.verification?.notes && <p className="mb-0">{beneficiary.verification.notes}</p>}
            {beneficiary.handover && <p className="mb-0">
              Handed over by {beneficiary.handover.coordinator?.fullName} on {shortDate(beneficiary.handover.handedOverAt)}
              {" · "}{paymentMethods[beneficiary.handover.method]}{beneficiary.handover.reference && ` · ${beneficiary.handover.reference}`}
            </p>}
            {isVerified && beneficiary.verification?.outcome === "approved" && !beneficiary.handover && (
              remainingBudget >= beneficiary.verification.approvedAmount
                ? <HandoverForm beneficiary={beneficiary} coordinators={activeCoordinators} saving={saving || uploading} onSubmit={submit} />
                : <p className="mb-0">Increase the program budget before recording this handover.</p>
            )}
          </article>
        ))}
      </section>

      {hasAllocations && <section className="program-workflow-section" aria-labelledby="workflow-funding">
        <h2 id="workflow-funding">Previously recorded allocations</h2>
        {pendingAllocations.map((allocation) => (
          <p key={allocation._id} className="mb-0">Pending · {allocation.donation?.purpose || "Donation"} · {formatProgramAmount(allocation.allocatedAmount)}</p>
        ))}
        {allocations.map((allocation) => (
          <p key={allocation._id} className="mb-0">{allocation.allocationId} · {allocation.donation?.purpose || "Donation"} · {formatProgramAmount(allocation.allocatedAmount)}</p>
        ))}
        {isVerified && pendingAllocations.length > 0 && <div><Button disabled={saving || uploading} onClick={() => setPendingAction("fund")}>Confirm funding</Button></div>}
      </section>}

      <section className="program-workflow-section" aria-labelledby="workflow-media">
        <h2 id="workflow-media">Images and videos</h2>
        {!readOnly && (
          <Form onSubmit={uploadMedia}>
            <fieldset className="program-workflow" disabled={saving || uploading}>
              <ProgramMediaInput id="workflow-media-upload" files={mediaFiles} error={mediaError} onChange={(files, error) => {
                setMediaFiles(files);
                setMediaError(error);
                setMediaMessage("");
              }} />
              <div>
                <Button type="submit" disabled={!mediaFiles.length}>{uploading ? "Uploading…" : "Upload files"}</Button>
              </div>
            </fieldset>
          </Form>
        )}
        {mediaMessage && <p className="mb-0" role="status">{mediaMessage}</p>}
        <ProgramMediaGallery files={media} />
      </section>

      <ActivityHistory activities={activities} />

      {isVerified && <div className="program-workflow-actions">
        <Button disabled={saving || uploading || outstanding.length > 0 || pendingAllocations.length > 0} onClick={() => setPendingAction("close")}>Close program</Button>
        {outstanding.length > 0 && <span>Record all approved handovers before closing.</span>}
        {pendingAllocations.length > 0 && <span>Confirm or remove pending allocations before closing.</span>}
      </div>}
      <ConfirmationModal title={confirmation?.title} message={confirmation?.message} action={confirmation?.action}
        onCancel={() => setPendingAction(null)} onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (action) void submit(action);
        }} />
    </div>
  );
}
