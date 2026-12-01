import { useEffect, useState } from "react";
import { useNotifications } from "../../../components/shared/Toast/useNotifications";
import { getMembers, createMember, updateMember } from "../../../services/memberService";
import { archiveUser, activateUser } from "../../../services/userService";
import { emptyMemberFilters } from "./memberOptions";

const emptyForm = {
  fullName: "",
  email: "",
  phoneNumber: "",
  bloodGroup: "",
  education: "",
  occupation: "",
  village: "",
  city: "",
  district: "",
  state: "",
  pinCode: "",
};

const requiredFields = ["fullName", "email", "phoneNumber", "bloodGroup"];
const pageSize = 5;
const indiaYear = new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" });

export default function useMembers(initialSearch = "") {
  const notify = useNotifications();
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [filters, setFilters] = useState(emptyMemberFilters);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [validationErrors, setValidationErrors] = useState({});
  const [selectedPhoto, setSelectedPhoto] = useState(null);
const [photoPreview, setPhotoPreview] = useState("");
  const [totalMembers, setTotalMembers] = useState(0);
  const [permanentIdsCompletedCount, setPermanentIdsCompletedCount] = useState(null);
  const contributionYear = Number(indiaYear.format(new Date()));
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [listRevision, setListRevision] = useState(0);

  const changeSearch = (value) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleFilterChange = (name, value) => {
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));

    setCurrentPage(1);
  };

  const applyFilters = (nextFilters) => {
    setFilters(nextFilters);
    setCurrentPage(1);
  };

  useEffect(() => {
    let ignore = false;

    const fetchMembers = async () => {
      try {
        setLoading(true);
        setError("");

        // Send search term to backend
        const response = await getMembers({
          q: searchTerm.trim(),
          ...filters,
          page: currentPage,
          limit: pageSize,
          contributionYear,
        });
        if (ignore) return;

        const lastPage = Math.max(1, response.totalPages);
        if (currentPage > lastPage) {
          setCurrentPage(lastPage);
          return;
        }

        const formattedMembers = response.members.map((item) => ({
          id: item._id,
          userId: item.user?._id,
          memberId: item.memberId,
          photo: item.photo || "",
          fullName: item.user?.fullName || "",
          email: item.user?.email || "",
          role: item.user?.role || "",
          status: item.user?.status || "",
          phoneNumber: item.phoneNumber || "",
          bloodGroup: item.bloodGroup || "",
          education: item.education || "",
          occupation: item.occupation || "",
          village: item.address?.village || "",
          city: item.address?.city || "",
          district: item.address?.district || "",
          state: item.address?.state || "",
          pinCode: item.address?.pincode || "",
          createdBy: item.createdBy?.fullName || "",
          createdAt: item.createdAt,
          yearlyDonatedAmount: item.yearlyDonatedAmount ?? null,
          permanentIdCompleted: item.permanentIdCompleted ?? null,
        }));

        setMembers(formattedMembers);
        setTotalMembers(response.totalMembers);
        setPermanentIdsCompletedCount(response.summary?.permanentIdsCompletedCount ?? null);
        setTotalPages(response.totalPages);
      } catch (err) {
        if (ignore) return;
        console.error("Fetch Members Error:", err);
        setError(err.response?.data?.message || "Failed to fetch members.");
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchMembers();
    return () => {
      ignore = true;
    };
  }, [searchTerm, filters, currentPage, listRevision, contributionYear]);

  // =====================================
  // FIELD VALIDATION
  // =====================================

  const validateField = (name, value) => {
    const trimmedValue = value.trim();

    switch (name) {
      case "fullName":
        if (!trimmedValue) {
          return "Full name is required.";
        }

        if (trimmedValue.length < 3) {
          return "Name must contain at least 3 characters.";
        }

        if (!/^[a-zA-Z\s.'-]+$/.test(trimmedValue)) {
          return "Only letters and spaces are allowed.";
        }

        return "";

      case "email":
        if (!trimmedValue) {
          return "Email address is required.";
        }

        if (
          !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedValue)
        ) {
          return "Please enter a valid email address.";
        }

        return "";

      case "phoneNumber":
        if (!trimmedValue) {
          return "Phone number is required.";
        }

        if (!/^[6-9]\d{9}$/.test(trimmedValue)) {
          return "Enter a valid 10-digit Indian mobile number.";
        }

        return "";

      case "bloodGroup":
        if (!trimmedValue) {
          return "Please select a blood group.";
        }

        return "";

      default:
        return "";
    }
  };

  // =====================================
  // VALIDATE ALL FIELDS
  // =====================================

  const validateForm = () => {
    const errors = {};

    requiredFields.forEach((field) => {
      const error = validateField(field, formData[field]);

      if (error) {
        errors[field] = error;
      }
    });

    // Duplicate email validation
    const duplicateEmail = members.some(
      (member) =>
        member.email.toLowerCase() === formData.email.trim().toLowerCase() &&
        member.id !== editingId,
    );

    if (!errors.email && duplicateEmail) {
      errors.email = "This email address is already registered.";
    }

    setValidationErrors(errors);

    return Object.keys(errors).length === 0;
  };

  // =====================================
  // INPUT CHANGE
  // =====================================

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear or update field error while typing
    if (requiredFields.includes(name)) {
      const error = validateField(name, value);

      setValidationErrors((prev) => ({
        ...prev,
        [name]: error,
      }));
    }
  };
  // =====================================
// MEMBER PHOTO CHANGE
// =====================================

const handlePhotoChange = (e) => {
  const file = e.target.files?.[0];

  if (!file) return;

  // Allow only image files
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    notify("Please select a JPG, PNG, or WEBP image.", "danger");
    e.target.value = "";
    return;
  }

  // Maximum file size: 10 MB
  const maxSize = 10 * 1024 * 1024;

  if (file.size > maxSize) {
    notify("Photo size must not exceed 10 MB.", "danger");
    e.target.value = "";
    return;
  }

  setSelectedPhoto(file);
  setPhotoPreview(URL.createObjectURL(file));
};
// =====================================
// UPLOAD PHOTO TO CLOUDINARY
// =====================================

const uploadPhotoToCloudinary = async (file) => {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error("Cloudinary configuration is missing.");
  }

  const uploadData = new FormData();
  uploadData.append("file", file);
  uploadData.append("upload_preset", uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    {
      method: "POST",
      body: uploadData,
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error?.message || "Photo upload failed.");
  }

  return result.secure_url;
};

  // =====================================
  // BLUR VALIDATION
  // =====================================

  const handleBlur = (e) => {
    const { name, value } = e.target;

    if (requiredFields.includes(name)) {
      setValidationErrors((prev) => ({
        ...prev,
        [name]: validateField(name, value),
      }));
    }
  };

  // =====================================
  // OPEN ADD MODAL
  // =====================================

  const openAddModal = () => {
    setEditingId(null);
    setFormData({ ...emptyForm });
    setValidationErrors({});
    setIsModalOpen(true);
    setSelectedPhoto(null);
setPhotoPreview("");
  };

  // =====================================
  // OPEN EDIT MODAL
  // =====================================

  const openEditModal = (member) => {
    setEditingId(member.id);

    setFormData({
      ...emptyForm,
      ...member,
    });
    setSelectedPhoto(null);
setPhotoPreview(member.photo || "");

    setValidationErrors({});
    setIsModalOpen(true);
  };

  // =====================================
  // CLOSE MODAL
  // =====================================

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormData({ ...emptyForm });
    setValidationErrors({});
    setSelectedPhoto(null);
setPhotoPreview("");
  };

  // =====================================
  // SUBMIT FORM
  // =====================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving || !validateForm()) {
      return;
    }

    setSaving(true);
    try {
      let photoUrl = formData.photo || "";

if (selectedPhoto) {
  photoUrl = await uploadPhotoToCloudinary(selectedPhoto);
}
      const memberData = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        bloodGroup: formData.bloodGroup,
        education: formData.education,
        occupation: formData.occupation,
        address: {
          village: formData.village || "",
          city: formData.city || "",
          district: formData.district || "",
          state: formData.state || "",
          pincode: formData.pinCode || "",
        },
        photo: photoUrl,
      };

      if (editingId !== null) {
        await updateMember(editingId, memberData);
        notify("Member updated successfully!", "success");
      } else {
        await createMember(memberData);
        notify("Member created successfully!", "success");
      }

      closeModal();
      changeSearch("");
      setFilters(emptyMemberFilters);
      setListRevision((revision) => revision + 1);
    } catch (err) {
      console.error("Save Member Error:", err);
      notify(err.response?.data?.message || "Failed to save member.", "danger");
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // ARCHIVE / RESTORE MEMBER
  // =====================================
  const handleArchiveToggle = async (member) => {
    const isArchived = member.status === "archived";

    try {
      if (isArchived) {
        await activateUser(member.userId);
      } else {
        await archiveUser(member.userId);
      }

      setListRevision((revision) => revision + 1);

      notify(
        isArchived
          ? "Member retrieved successfully"
          : "Member archived successfully",
        "success",
      );
    } catch (error) {
      console.error("Archive/Retrieve Error:", error);

      notify(error.response?.data?.message || "Failed to update member status", "danger");
    }
  };

  return {
    members,
    loading,
    error,
    searchTerm,
    changeSearch,
    filters,
    handleFilterChange,
    applyFilters,
    currentPage,
    setCurrentPage,
    totalPages,
    totalMembers,
    permanentIdsCompletedCount,
    contributionYear,
    isModalOpen,
    saving,
    editingId,
    formData,
    validationErrors,
    handleInputChange,
    handleBlur,
    selectedPhoto,
photoPreview,
handlePhotoChange,
    handleSubmit,
    openAddModal,
    openEditModal,
    closeModal,
    pendingStatusChange,
    setPendingStatusChange,
    handleArchiveToggle,
  };
}
