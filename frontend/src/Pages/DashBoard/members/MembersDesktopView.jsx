import { Alert, Badge, Card, Form, Spinner } from "react-bootstrap";
import { FaPlus, FaEdit, FaArchive, FaTrashRestore, FaSearch, FaEye ,FaUser} from "react-icons/fa";
import SButton from "../../../components/shared/Button/Button";
import TablePagination from "../../../components/shared/Pagination/TablePagination";
import STable from "../../../components/shared/Table/STable";
import MemberFilterFields from "./MemberFilterFields";
import MembersStats from "./MembersStats";
import PermanentIdStatus from "./PermanentIdStatus";
import { formatMemberStatus, formatYearlyDonation } from "./memberOptions";

export default function MembersDesktopView({ model, onViewMember, highlightedId }) {
  const {
    members, loading, error, searchTerm, changeSearch, filters, handleFilterChange,
    currentPage, setCurrentPage, totalPages, totalMembers, openAddModal,
    openEditModal, setPendingStatusChange, contributionYear, permanentIdsCompletedCount,
  } = model;

  const memberColumns = [
    {
      key: "memberId",
      label: "Member ID",
      render: (member) => <span className="dashboard-record-id">{member.memberId || "N/A"}</span>,
    },
    {
  key: "photo",
  label: "Photo",
  render: (member) => (
    <div className="member-table-avatar">
      {member.photo ? (
        <img
          src={member.photo}
          alt={`${member.fullName} profile`}
          className="member-table-photo"
        />
      ) : (
        <div className="member-table-photo-placeholder">
          {member.fullName?.charAt(0)?.toUpperCase() || <FaUser />}
        </div>
      )}
    </div>
  ),
},
    {
      key: "fullName",
      label: "Member",
      render: (member) => (
        <>
          <span className="member-full-name">{member.fullName}</span>
          {member.role && <small className="dashboard-record-subtitle">{member.role}</small>}
        </>
      ),
    },
    { key: "email", label: "Email" },
    { key: "phoneNumber", label: "Phone" },
    {
      key: "bloodGroup",
      label: "Blood Group",
      render: (member) => (
        <Badge bg="" className="blood-group-badge">{member.bloodGroup || "N/A"}</Badge>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (member) => (
        <Badge bg=""
          className={`status-badge ${
            member.status === "active" ? "status-active" : "status-inactive"
          }`}
        >
          {formatMemberStatus(member.status)}
        </Badge>
      ),
    },
    {
      key: "address",
      label: "Address",
      render: (member) => (
        <div className="member-address">
          <span>{member.village}</span>
          <span>{member.city}</span>
        </div>
      ),
    },
    {
      key: "yearlyDonatedAmount",
      label: `Yearly donated amount (${contributionYear})`,
      render: (member) => (
        <strong className="dashboard-record-amount">{formatYearlyDonation(member.yearlyDonatedAmount)}</strong>
      ),
    },
    {
      key: "permanentIdCompleted",
      label: `Permanent ID status (${contributionYear})`,
      render: (member) => <PermanentIdStatus completed={member.permanentIdCompleted} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (member) => (
        <div className="action-buttons">
          <SButton variant="plain" className="member-view-btn" onClick={() => onViewMember(member)}
            title="View member" aria-label={`View ${member.fullName}`}
          >
            <FaEye aria-hidden="true" />
          </SButton>
          <SButton
            variant="plain"
            className="edit-btn"
            onClick={() => openEditModal(member)}
            title="Edit member"
            aria-label={`Edit ${member.fullName}`}
          >
            <FaEdit />
          </SButton>
          <SButton
            variant="plain"
            className={
              member.status === "archived" ? "retrieve-btn" : "archive-btn"
            }
            onClick={() => setPendingStatusChange(member)}
            title={
              member.status === "archived" ? "Restore Member" : "Archive Member"
            }
            aria-label={`${member.status === "archived" ? "Restore" : "Archive"} ${member.fullName}`}
          >
            {member.status === "archived" ? <FaTrashRestore /> : <FaArchive />}
          </SButton>
        </div>
      ),
    },
  ];

  return (
    <div className="members-page">
      {/* PAGE HEADER */}
      <div className="members-header">
        <div>
          <h2 className="members-title">Members Management</h2>

          <p className="members-subtitle">
            Manage and organize your registered members.
          </p>
        </div>

        <SButton variant="primary-action" onClick={openAddModal}>
          <FaPlus aria-hidden="true" />
          Add New Member
        </SButton>
      </div>

      <MembersStats totalMembers={totalMembers} permanentIdsCompletedCount={permanentIdsCompletedCount}
        contributionYear={contributionYear} />

      {/* MEMBERS TABLE */}
      <Card className="members-card">
        <div className="member-toolbar">
          <h3 className="member-section-title">All Members</h3>

          <div className="member-toolbar-actions">
            {/* SEARCH */}
            <div className="member-search">
              <FaSearch className="member-search-icon" />
              <Form.Control
                type="text"
                aria-label="Search members"
                placeholder="Search members..."
                className="member-search-input"
                value={searchTerm}
                onChange={(event) => changeSearch(event.target.value)}
              />
            </div>

            <MemberFilterFields filters={filters} onChange={handleFilterChange} />
          </div>
        </div>

        {loading && (
          <p className="px-3 pt-3 d-flex align-items-center gap-2" role="status">
            <Spinner as="span" size="sm" aria-hidden="true" /> Loading members...
          </p>
        )}

        {error && <Alert variant="danger" className="mx-3 mt-3">{error}</Alert>}
        <STable
          columns={memberColumns}
          data={members}
          rowKey="id"
          getRowClassName={(member) => member.id === highlightedId ? "activity-record-highlight" : undefined}
          className="members-table"
          emptyMessage="No members found."
          emptyClassName="members-empty"
          aria-label="Members"
        />
        <TablePagination
          page={currentPage}
          totalPages={totalPages}
          loading={loading}
          onPageChange={setCurrentPage}
          label="Members pagination"
          itemsShown={members.length}
          totalItems={totalMembers}
          itemLabel="members"
        />
      </Card>

    </div>
  );
}
