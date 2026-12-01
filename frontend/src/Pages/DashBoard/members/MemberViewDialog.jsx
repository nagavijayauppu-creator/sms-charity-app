import { Modal } from "react-bootstrap";
import SButton from "../../../components/shared/Button/Button";
import PermanentIdStatus from "./PermanentIdStatus";
import { formatMemberStatus, formatYearlyDonation } from "./memberOptions";

const memberDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export default function MemberViewDialog({ member, contributionYear, onClose }) {
  const fields = member ? [
    ["Member ID", member.memberId && <span className="dashboard-record-id">{member.memberId}</span>],
    ["Account status", formatMemberStatus(member.status)],
    ["Email", member.email],
    ["Phone", member.phoneNumber],
    ["Role", formatMemberStatus(member.role)],
    ["Blood group", member.bloodGroup],
    ["Education", member.education],
    ["Occupation", member.occupation],
    ["Address", [member.village, member.city, member.district, member.state, member.pinCode].filter(Boolean).join(", ")],
    [
      `Yearly donated amount (${contributionYear})`,
      <strong className="dashboard-record-amount">{formatYearlyDonation(member.yearlyDonatedAmount)}</strong>,
    ],
    [`Permanent ID status (${contributionYear})`, <PermanentIdStatus completed={member.permanentIdCompleted} />],
    ["Created by", member.createdBy],
    ["Created on", member.createdAt && memberDate.format(new Date(member.createdAt))],
  ] : [];

  return (
    <Modal show={Boolean(member)} onHide={onClose} centered scrollable size="lg" fullscreen="md-down"
      aria-labelledby="member-view-title"
    >
      <Modal.Header closeButton closeLabel="Close member details">
        <Modal.Title as="h2" id="member-view-title">Member details</Modal.Title>
      </Modal.Header>
      <Modal.Body>
  <div className="member-view-profile">
    {member?.photo ? (
      <img
        src={member.photo}
        alt={`${member.fullName || "Member"} profile`}
        className="member-view-photo"
      />
    ) : (
      <div className="member-view-photo-placeholder">
        {member?.fullName?.charAt(0)?.toUpperCase() || "M"}
      </div>
    )}

    <h3 className="member-view-name">{member?.fullName || "Member"}</h3>
  </div>
        <dl className="member-view-fields">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </Modal.Body>
      <Modal.Footer>
        <SButton variant="outline-secondary" label="Close" onClick={onClose} />
      </Modal.Footer>
    </Modal>
  );
}
