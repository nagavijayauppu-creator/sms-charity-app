export const workflowLabels = {
  under_verification: "Under verification",
  verified: "Verified",
  closed: "Closed",
};

export const programMediaTypes = [
  "image/jpeg", "image/png", "image/gif", "image/webp",
  "video/mp4", "video/webm", "video/quicktime",
];

export const programMediaAccept = programMediaTypes.join(",");

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const formatProgramAmount = (amount) => currency.format(amount ?? 0);

export const programError = (error, fallback) => error.response?.data?.message || fallback;

