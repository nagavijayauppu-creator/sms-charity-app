import bcrypt from "bcryptjs";
import User from "../models/User.js";
import MemberDetails from "../models/MemberDetails.js";
import Donation from "../models/Donation.js";
import { generateMemberId } from "../utils/generateMemberId.js";
import { recordDashboardActivity } from "../utils/dashboardActivity.js";
import mongoose from "mongoose";

const annualTargetPaise = 120_000;
const indiaOffsetMs = 330 * 60 * 1000;

function contributionStages(year) {
  const start = new Date(Date.UTC(year, 0, 1) - indiaOffsetMs);
  const end = new Date(Date.UTC(year + 1, 0, 1) - indiaOffsetMs);

  return [
    {
      $lookup: {
        from: Donation.collection.name,
        localField: "user._id",
        foreignField: "user",
        pipeline: [
          {
            $match: {
              donorType: "individual",
              status: "active",
              donationDate: { $gte: start, $lt: end },
            },
          },
          {
            $group: {
              _id: null,
              paise: {
                $sum: {
                  $round: [{ $multiply: [{ $toDecimal: "$amount" }, 100] }, 0],
                },
              },
            },
          },
        ],
        as: "annualContribution",
      },
    },
    {
      $set: {
        annualContribution: {
          $ifNull: [{ $first: "$annualContribution.paise" }, 0],
        },
      },
    },
    {
      $set: {
        yearlyDonatedAmount: {
          $toDouble: { $divide: ["$annualContribution", 100] },
        },
        permanentIdCompleted: {
          $gte: ["$annualContribution", annualTargetPaise],
        },
      },
    },
    { $unset: "annualContribution" },
  ];
}

// 1. Admin Creates Member
export const createMember = async (req, res) => {
  try {
    const {
      fullName,
      email,
      phoneNumber,
      bloodGroup,
      photo,
      education,
      address,
      occupation,
    } = req.body;

    if (!fullName || !email) {
      return res.status(400).json({
        message: "Please provide fullName and email",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash("12345678", 10);
    const memberId = await generateMemberId();

    // Create User document
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "member",
      status: "active",
    });

    try {
      // Create separate MemberDetails document
      const memberDetails = await MemberDetails.create({
        user: user._id,
        memberId,
        phoneNumber,
        bloodGroup,
        photo: photo || "",
        education,
        address: address || {},
        occupation,
        createdBy: req.user._id,
      });

      await recordDashboardActivity({
        type: "member.added",
        recordId: memberDetails._id,
        code: memberId,
        name: user.fullName,
        actor: req.user._id,
      });

      return res.status(201).json({
        message: "Member created successfully",
        user: {
          id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          status: user.status,
        },
        memberDetails,
        defaultPassword: "12345678",
      });
    } catch (error) {
      // Delete User if MemberDetails creation fails
      await User.findByIdAndDelete(user._id);
      throw error;
    }
  } catch (error) {
    console.error("Create member error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email or Member ID already exists",
      });
    }

    return res.status(500).json({
      message: "Failed to create member",
      error: error.message,
    });
  }
};

// 2. Get All Members with Search, Filters and Pagination
export const getAllMemberDetails = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      q = "",
      status,
      role,
      bloodGroup,
      city,
      district,
      state,
      education,
      occupation,
      dateFrom,
      dateTo,
      createdBy,
      contributionYear,
      permanentIdStatus,
      sortBy = "createdAt",
      sort = "desc",
    } = req.query;

    if (
      contributionYear !== undefined &&
      (typeof contributionYear !== "string" ||
        !/^[1-9]\d{3}$/.test(contributionYear))
    ) {
      return res
        .status(400)
        .json({ message: "contributionYear must be a four-digit year" });
    }
    const year =
      contributionYear === undefined ? null : Number(contributionYear);
    if (
      permanentIdStatus &&
      !["completed", "pending"].includes(permanentIdStatus)
    ) {
      return res
        .status(400)
        .json({ message: "permanentIdStatus must be completed or pending" });
    }
    if (permanentIdStatus && year === null) {
      return res
        .status(400)
        .json({
          message:
            "contributionYear is required when filtering by permanentIdStatus",
        });
    }

    const pageNumber = Math.max(1, parseInt(page, 10) || 1);
    const limitNumber = Math.max(1, parseInt(limit, 10) || 10);

    const allowedSortFields = ["createdAt", "memberId", "fullName", "email"];

    const selectedSort = allowedSortFields.includes(sortBy)
      ? sortBy
      : "createdAt";

    const sortOrder = sort.toLowerCase() === "asc" ? 1 : -1;

    // Match MemberDetails fields
    const memberMatch = {};

    if (bloodGroup) memberMatch.bloodGroup = bloodGroup;
    if (education) memberMatch.education = new RegExp(`^${education}$`, "i");
    if (occupation) memberMatch.occupation = new RegExp(`^${occupation}$`, "i");

    if (city) memberMatch["address.city"] = new RegExp(`^${city}$`, "i");
    if (district)
      memberMatch["address.district"] = new RegExp(`^${district}$`, "i");
    if (state) memberMatch["address.state"] = new RegExp(`^${state}$`, "i");

    if (createdBy) {
      if (!mongoose.Types.ObjectId.isValid(createdBy)) {
        return res.status(400).json({ message: "Invalid createdBy ID" });
      }
      memberMatch.createdBy = new mongoose.Types.ObjectId(createdBy);
    }

    if (dateFrom || dateTo) {
      memberMatch.createdAt = {};

      if (dateFrom) {
        const from = new Date(dateFrom);
        if (Number.isNaN(from.getTime())) {
          return res.status(400).json({ message: "Invalid dateFrom" });
        }
        memberMatch.createdAt.$gte = from;
      }

      if (dateTo) {
        const to = new Date(dateTo);
        if (Number.isNaN(to.getTime())) {
          return res.status(400).json({ message: "Invalid dateTo" });
        }
        to.setHours(23, 59, 59, 999);
        memberMatch.createdAt.$lte = to;
      }
    }

    const pipeline = [
      { $match: memberMatch },
      {
        $lookup: {
          from: User.collection.name,
          localField: "user",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
    ];

    // Linked User filters
    const userMatch = {};

    if (status) userMatch["user.status"] = status;
    if (role) userMatch["user.role"] = role;

    if (q.trim()) {
      const searchRegex = new RegExp(
        q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );

      userMatch.$or = [
        { memberId: searchRegex },
        { phoneNumber: searchRegex },
        { "user.fullName": searchRegex },
        { "user.email": searchRegex },
      ];
    }
    if (q.trim()) {
      const searchRegex = new RegExp(
        q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );

      userMatch.$or = [
        // Member details
        { memberId: searchRegex },
        { phoneNumber: searchRegex },
        { bloodGroup: searchRegex },
        { education: searchRegex },
        { occupation: searchRegex },

        // User details
        { "user.fullName": searchRegex },
        { "user.email": searchRegex },

        // Address details
        { "address.village": searchRegex },
        { "address.city": searchRegex },
        { "address.district": searchRegex },
        { "address.state": searchRegex },
        { "address.pincode": searchRegex },
      ];
    }

    if (Object.keys(userMatch).length) {
      pipeline.push({ $match: userMatch });
    }

    // Sorting before pagination
    const sortFieldMap = {
      createdAt: "createdAt",
      memberId: "memberId",
      fullName: "user.fullName",
      email: "user.email",
    };

    pipeline.push({
      $sort: {
        [sortFieldMap[selectedSort]]: sortOrder,
        _id: -1,
      },
    });

    if (year !== null) pipeline.push(...contributionStages(year));
    if (permanentIdStatus) {
      pipeline.push({
        $match: { permanentIdCompleted: permanentIdStatus === "completed" },
      });
    }

    // Total count and paginated data
    pipeline.push({
      $facet: {
        metadata:
          year === null
            ? [{ $count: "totalMembers" }]
            : [
                {
                  $group: {
                    _id: null,
                    totalMembers: { $sum: 1 },
                    permanentIdsCompletedCount: {
                      $sum: { $cond: ["$permanentIdCompleted", 1, 0] },
                    },
                  },
                },
              ],
        members: [
          { $skip: (pageNumber - 1) * limitNumber },
          { $limit: limitNumber },
          {
            $lookup: {
              from: User.collection.name,
              localField: "createdBy",
              foreignField: "_id",
              as: "createdBy",
            },
          },
          {
            $unwind: {
              path: "$createdBy",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              "user.password": 0,
              "createdBy.password": 0,
            },
          },
        ],
      },
    });

    const result = await MemberDetails.aggregate(pipeline);

    const members = result[0]?.members || [];
    const totalMembers = result[0]?.metadata[0]?.totalMembers || 0;
    const summary = {
      permanentIdsCompletedCount:
        result[0]?.metadata[0]?.permanentIdsCompletedCount ?? 0,
    };

    return res.status(200).json({
      message: "Members fetched successfully",
      totalMembers,
      currentPage: pageNumber,
      totalPages: Math.ceil(totalMembers / limitNumber),
      limit: limitNumber,
      members,
      ...(year !== null && { contributionYear: year, summary }),
    });
  } catch (error) {
    console.error("Get members error:", error);

    return res.status(500).json({
      message: "Failed to fetch members",
      error: error.message,
    });
  }
};

// 3. Get Member By ID
export const getMemberDetailsById = async (req, res) => {
  try {
    const member = await MemberDetails.findById(req.params.id)
      .populate("user", "fullName email role status")
      .populate("createdBy", "fullName email");

    if (!member) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    return res.status(200).json({
      message: "Member details fetched successfully",
      member,
    });
  } catch (error) {
    console.error("Get member error:", error);

    return res.status(500).json({
      message: "Failed to fetch member details",
      error: error.message,
    });
  }
};

// 4. Update Member Details
export const updateMemberDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      fullName,
      email,
      phoneNumber,
      bloodGroup,
      education,
      address,
      occupation,
      photo,
    } = req.body;

    const member = await MemberDetails.findById(id);

    if (!member) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    // Update linked User fields
    const userUpdates = {};

    if (fullName !== undefined) {
      userUpdates.fullName = fullName.trim();
    }

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();

      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: member.user },
      });

      if (existingUser) {
        return res.status(409).json({
          message: "Email already registered",
        });
      }

      userUpdates.email = normalizedEmail;
    }

    if (Object.keys(userUpdates).length > 0) {
      await User.findByIdAndUpdate(
        member.user,
        { $set: userUpdates },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );
    }

    // Update MemberDetails fields
    const memberUpdates = {};
    if (photo !== undefined) {
      memberUpdates.photo = photo;
    }

    if (phoneNumber !== undefined) {
      memberUpdates.phoneNumber = phoneNumber;
    }

    if (bloodGroup !== undefined) {
      memberUpdates.bloodGroup = bloodGroup;
    }

    if (education !== undefined) {
      memberUpdates.education = education;
    }

    if (occupation !== undefined) {
      memberUpdates.occupation = occupation;
    }

    // Update address fields individually
    if (address !== undefined) {
      if (
        typeof address !== "object" ||
        address === null ||
        Array.isArray(address)
      ) {
        return res.status(400).json({
          message: "Address must be an object",
        });
      }

      const allowedAddressFields = [
        "village",
        "city",
        "district",
        "state",
        "pincode",
      ];

      for (const field of allowedAddressFields) {
        if (address[field] !== undefined) {
          memberUpdates[`address.${field}`] = address[field];
        }
      }
    }

    if (Object.keys(memberUpdates).length > 0) {
      await MemberDetails.findByIdAndUpdate(
        id,
        { $set: memberUpdates },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );
    }

    // Fetch updated member details
    const updatedMember = await MemberDetails.findById(id)
      .populate("user", "fullName email role status")
      .populate("createdBy", "fullName email");

    if (Object.keys(userUpdates).length || Object.keys(memberUpdates).length) {
      await recordDashboardActivity({
        type: "member.updated",
        recordId: updatedMember._id,
        code: updatedMember.memberId,
        name: updatedMember.user?.fullName || updatedMember.memberId,
        actor: req.user._id,
      });
    }

    return res.status(200).json({
      message: "Member details updated successfully",
      member: updatedMember,
    });
  } catch (error) {
    console.error("Update member error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    return res.status(500).json({
      message: "Failed to update member details",
      error: error.message,
    });
  }
};
