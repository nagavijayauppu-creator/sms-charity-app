import { Form, Modal } from "react-bootstrap";
import SButton from "../../../components/shared/Button/Button";
import { bloodGroups } from "./memberOptions";

export default function MemberFormDialog({ model }) {
  const {
    isModalOpen, closeModal, saving, editingId, formData, validationErrors,
    handleInputChange, handleBlur, handleSubmit,selectedPhoto,
  photoPreview,
  handlePhotoChange,
  } = model;

  return (
    <Modal
      show={isModalOpen}
      onHide={saving ? undefined : closeModal}
      centered
      scrollable
      size="lg"
      fullscreen="md-down"
      className="member-form-dialog"
      aria-labelledby="member-form-title"
      aria-describedby="member-form-description"
    >
      <Modal.Header closeButton={!saving}>
        <div>
          <Modal.Title as="h2" id="member-form-title">
            {editingId !== null ? "Edit Member" : "Add New Member"}
          </Modal.Title>
          <p id="member-form-description" className="mb-0 small text-muted">
            Enter the details to{" "}
            {editingId !== null ? "update" : "create"} a member.
          </p>
        </div>
      </Modal.Header>
      <Modal.Body as={Form} id="member-form" className="dashboard-form" onSubmit={handleSubmit} noValidate>
       
        {/* FULL NAME */}
        <Form.Group className="modal-field" controlId="member-fullName">
          <Form.Label className="modal-label">
            Full Name <span className="required-star">*</span>
          </Form.Label>

          <Form.Control
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleInputChange}
            onBlur={handleBlur}
            placeholder="Enter full name"
            isInvalid={!!validationErrors.fullName}
            aria-invalid={!!validationErrors.fullName}
            aria-describedby={validationErrors.fullName ? "member-fullName-error" : undefined}
          />

          {validationErrors.fullName && (
            <Form.Control.Feedback type="invalid" id="member-fullName-error">
              {validationErrors.fullName}
            </Form.Control.Feedback>
          )}
        </Form.Group>

        {/* EMAIL */}
        <Form.Group className="modal-field" controlId="member-email">
          <Form.Label className="modal-label">
            Email Address <span className="required-star">*</span>
          </Form.Label>

          <Form.Control
            type="email"
            name="email"
            value={formData.email}
            onChange={handleInputChange}
            onBlur={handleBlur}
            placeholder="Enter email address"
            isInvalid={!!validationErrors.email}
            aria-invalid={!!validationErrors.email}
            aria-describedby={validationErrors.email ? "member-email-error" : undefined}
          />

          {validationErrors.email && (
            <Form.Control.Feedback type="invalid" id="member-email-error">{validationErrors.email}</Form.Control.Feedback>
          )}
        </Form.Group>

        {/* PHONE */}
        <Form.Group className="modal-field" controlId="member-phoneNumber">
          <Form.Label className="modal-label">
            Phone Number <span className="required-star">*</span>
          </Form.Label>

          <Form.Control
            type="tel"
            name="phoneNumber"
            value={formData.phoneNumber}
            onChange={handleInputChange}
            onBlur={handleBlur}
            placeholder="Enter 10-digit phone number"
            maxLength={10}
            inputMode="numeric"
            isInvalid={!!validationErrors.phoneNumber}
            aria-invalid={!!validationErrors.phoneNumber}
            aria-describedby={validationErrors.phoneNumber ? "member-phoneNumber-error" : undefined}
          />

          {validationErrors.phoneNumber && (
            <Form.Control.Feedback type="invalid" id="member-phoneNumber-error">
              {validationErrors.phoneNumber}
            </Form.Control.Feedback>
          )}
        </Form.Group>

        {/* BLOOD GROUP */}
        <Form.Group className="modal-field" controlId="member-bloodGroup">
          <Form.Label className="modal-label">
            Blood Group <span className="required-star">*</span>
          </Form.Label>

          <Form.Select
            name="bloodGroup"
            value={formData.bloodGroup}
            onChange={handleInputChange}
            onBlur={handleBlur}
            isInvalid={!!validationErrors.bloodGroup}
            aria-invalid={!!validationErrors.bloodGroup}
            aria-describedby={validationErrors.bloodGroup ? "member-bloodGroup-error" : undefined}
          >
            <option value="">Select blood group</option>
            {bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}
          </Form.Select>

          {validationErrors.bloodGroup && (
            <Form.Control.Feedback type="invalid" id="member-bloodGroup-error">
              {validationErrors.bloodGroup}
            </Form.Control.Feedback>
          )}
        </Form.Group>

        {/* EDUCATION */}
        <Form.Group className="modal-field" controlId="member-education">
          <Form.Label className="modal-label">Education</Form.Label>

          <Form.Control
            type="text"
            name="education"
            value={formData.education}
            onChange={handleInputChange}
            placeholder="Enter education"
          />
        </Form.Group>

        {/* OCCUPATION */}
        <Form.Group className="modal-field" controlId="member-occupation">
          <Form.Label className="modal-label">Occupation</Form.Label>

          <Form.Control
            type="text"
            name="occupation"
            value={formData.occupation}
            onChange={handleInputChange}
            placeholder="Enter occupation"
          />
        </Form.Group>

        {/* ADDRESS SECTION */}
        <div className="dashboard-form-full-width">
          <h4 className="address-section-title">Address Details</h4>
        </div>

        {/* VILLAGE */}
        <Form.Group className="modal-field" controlId="member-village">
          <Form.Label className="modal-label">Village</Form.Label>
          <Form.Control
            type="text"
            name="village"
            value={formData.village}
            onChange={handleInputChange}
            placeholder="Enter village"
          />
        </Form.Group>

        {/* CITY */}
        <Form.Group className="modal-field" controlId="member-city">
          <Form.Label className="modal-label">City</Form.Label>

          <Form.Control
            type="text"
            name="city"
            value={formData.city}
            onChange={handleInputChange}
            placeholder="Enter city"
          />
        </Form.Group>
        {/* DISTRICT */}
        <Form.Group className="modal-field" controlId="member-district">
          <Form.Label className="modal-label">District</Form.Label>
          <Form.Control
            type="text"
            name="district"
            value={formData.district}
            onChange={handleInputChange}
            placeholder="Enter district"
          />
        </Form.Group>

        {/* STATE */}
        <Form.Group className="modal-field" controlId="member-state">
          <Form.Label className="modal-label">State</Form.Label>

          <Form.Control
            type="text"
            name="state"
            value={formData.state}
            onChange={handleInputChange}
            placeholder="Enter state"
          />
        </Form.Group>

        {/* PIN CODE */}
        <Form.Group className="modal-field" controlId="member-pinCode">
          <Form.Label className="modal-label">PIN Code</Form.Label>

          <Form.Control
            type="text"
            name="pinCode"
            value={formData.pinCode}
            onChange={handleInputChange}
            placeholder="Enter PIN code"
            maxLength={6}
          />
        </Form.Group>
         {/* MEMBER PHOTO */}
<Form.Group className="modal-field dashboard-form-full-width" controlId="member-photo">
  <Form.Label className="modal-label">
    Member Photo <span className="text-muted">(Optional)</span>
  </Form.Label>

  {photoPreview && (
    <div className="mb-3">
      <img
        src={photoPreview}
        alt="Member preview"
        style={{
          width: "110px",
          height: "110px",
          objectFit: "cover",
          borderRadius: "50%",
          border: "2px solid #dee2e6",
        }}
      />
    </div>
  )}

  <Form.Control
    type="file"
    accept="image/jpeg,image/png,image/webp"
    onChange={handlePhotoChange}
    disabled={saving}
  />

  <Form.Text className="text-muted">
    JPG, PNG or WEBP. Maximum file size: 10 MB.
  </Form.Text>

  {selectedPhoto && (
    <div className="small text-muted mt-1">
      Selected: {selectedPhoto.name}
    </div>
  )}
</Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <SButton variant="outline-secondary" label="Cancel" onClick={closeModal} disabled={saving} />
        <SButton
          type="submit"
          form="member-form"
          label={editingId !== null ? "Update Member" : "Save Member"}
          loading={saving}
        />
      </Modal.Footer>
    </Modal>
  );
}
