
import Program from "../models/Program.js";
import User from "../models/User.js";
import MemberDetails from "../models/MemberDetails.js";
// GET PUBLIC IMPACT
export const getPublicImpact = async (req, res) => {
  try {
    const programs = await Program.countDocuments({
      status: { $ne: "archived" },
    });

   const members = await MemberDetails.countDocuments({
  user: {
    $in: await User.find({ role: "member", status: "active" }).distinct("_id"),
  },
});

    return res.status(200).json({
      success: true,
      message: "Public impact info fetched successfully",
      data: { programs, members },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch public impact info",
      error: error.message,
    });
  }
};

// GET PUBLIC PROGRAMS
export const getPublicPrograms = async (req, res) => {
  try {
    const programs = await Program.find({
      status: { $ne: "archived" },
    })
      .select("programId programName description location status media createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const data = programs.map((program) => ({
      _id: program._id,
      programId: program.programId,
      title: program.programName,
      description: program.description,
      location: program.location,
      image:
        program.media?.find((file) => file.resourceType === "image")?.fileUrl || "",
      media: (program.media || []).map((file) => ({
        _id: file._id,
        fileName: file.fileName,
        title: file.title,
        description: file.description,
        fileUrl: file.fileUrl,
        resourceType: file.resourceType,
        mimeType: file.mimeType,
      })),
      createdAt: program.createdAt,
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    console.error("Get public programs error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch public programs",
      error: error.message,
    });
  }
};

// GET PUBLIC GALLERY
export const getPublicGallery = async (req, res) => {
  try {
    const programs = await Program.find({
      status: { $ne: "archived" },
      "media.0": { $exists: true },
    })
      .select("programId programName media")
      .sort({ createdAt: -1 })
      .lean();

    const gallery = programs.flatMap((program) =>
      (program.media || []).map((file) => ({
        _id: file._id,
        title: file.title || program.programName,
        programName: program.programName,
        fileUrl: file.fileUrl,
        resourceType: file.resourceType,
        mimeType: file.mimeType,
      }))
    );

    return res.status(200).json({
      success: true,
      count: gallery.length,
      data: gallery,
    });
  } catch (error) {
    console.error("Get public gallery error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch public gallery",
      error: error.message,
    });
  }
};
