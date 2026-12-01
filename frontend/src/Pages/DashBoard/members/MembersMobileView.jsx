import { useState } from "react";
import { Alert, Badge, Form, Offcanvas, Spinner } from "react-bootstrap";
import {
  FaArchive,
  FaEdit,
  FaEye,
  FaFilter,
  FaPlus,
  FaSearch,
  FaTrashRestore,
  FaUser,
} from "react-icons/fa";
import SButton from "../../../components/shared/Button/Button";
import TablePagination from "../../../components/shared/Pagination/TablePagination";
import MemberFilterFields from "./MemberFilterFields";
import MembersStats from "./MembersStats";
import PermanentIdStatus from "./PermanentIdStatus";
import {
  emptyMemberFilters,
  formatMemberStatus,
  formatYearlyDonation,
} from "./memberOptions";
import "./MembersMobileView.css";

function MemberCard({
  member,
  contributionYear,
  onView,
  onEdit,
  onStatusChange,
  highlighted,
}) {
  const isArchived = member.status === "archived";
  const statusAction = isArchived ? "Restore" : "Archive";
  const StatusIcon = isArchived ? FaTrashRestore : FaArchive;
  const location = [member.village, member.city].filter(Boolean).join(", ");

  return (
    <li
      className={`mobile-member-card${highlighted ? " activity-record-highlight" : ""}`}
    >
      <div className="mobile-member-card-header">
        <div className="mobile-member-identity">
          <div className="mobile-member-avatar">
            {member.photo ? (
              <img
                src={member.photo}
                alt={`${member.fullName} profile`}
                className="mobile-member-photo"
              />
            ) : (
              <div className="mobile-member-photo-placeholder">
                {member.fullName?.charAt(0)?.toUpperCase() || <FaUser />}
              </div>
            )}
          </div>

          <div className="mobile-member-info">
            <h2>{member.fullName}</h2>
            <span className="dashboard-record-id">
              {member.memberId || "N/A"}
            </span>
          </div>
        </div>
        <Badge
          bg=""
          className={`status-badge ${member.status === "active" ? "status-active" : "status-inactive"}`}
        >
          {formatMemberStatus(member.status)}
        </Badge>
      </div>
      <dl className="mobile-member-details">
        <div className="mobile-member-email">
          <dt>Email</dt>
          <dd>{member.email || "—"}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{member.phoneNumber || "—"}</dd>
        </div>
        <div>
          <dt>Blood group</dt>
          <dd>{member.bloodGroup || "—"}</dd>
        </div>
        <div>
          <dt>Occupation</dt>
          <dd>{member.occupation || "—"}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{location || "—"}</dd>
        </div>
        <div>
          <dt>Yearly donated amount ({contributionYear})</dt>
          <dd>
            <strong className="dashboard-record-amount">
              {formatYearlyDonation(member.yearlyDonatedAmount)}
            </strong>
          </dd>
        </div>
        <div>
          <dt>Permanent ID status ({contributionYear})</dt>
          <dd>
            <PermanentIdStatus completed={member.permanentIdCompleted} />
          </dd>
        </div>
      </dl>
      <div className="mobile-member-actions">
        <SButton
          variant="outline-secondary"
          onClick={() => onView(member)}
          aria-label={`View ${member.fullName}`}
        >
          <FaEye aria-hidden="true" /> View
        </SButton>
        <SButton
          variant="outline-primary"
          onClick={() => onEdit(member)}
          aria-label={`Edit ${member.fullName}`}
        >
          <FaEdit aria-hidden="true" /> Edit
        </SButton>
        <SButton
          variant={isArchived ? "outline-success" : "outline-secondary"}
          onClick={() => onStatusChange(member)}
          aria-label={`${statusAction} ${member.fullName}`}
        >
          <StatusIcon aria-hidden="true" /> {statusAction}
        </SButton>
      </div>
    </li>
  );
}

export default function MembersMobileView({
  model,
  onViewMember,
  highlightedId,
}) {
  const {
    members,
    loading,
    error,
    searchTerm,
    changeSearch,
    filters,
    applyFilters,
    currentPage,
    setCurrentPage,
    totalPages,
    totalMembers,
    openAddModal,
    openEditModal,
    setPendingStatusChange,
    contributionYear,
    permanentIdsCompletedCount,
  } = model;
  const [draftFilters, setDraftFilters] = useState(null);
  const filterCount = Object.values(filters).filter(Boolean).length;

  return (
    <section className="mobile-members" aria-labelledby="mobile-members-title">
      <header className="mobile-members-header">
        <h1 id="mobile-members-title">Members</h1>
        <SButton onClick={openAddModal}>
          <FaPlus aria-hidden="true" /> Add member
        </SButton>
      </header>

      <MembersStats
        totalMembers={totalMembers}
        permanentIdsCompletedCount={permanentIdsCompletedCount}
        contributionYear={contributionYear}
      />

      <div className="mobile-members-toolbar">
        <div className="mobile-members-search">
          <FaSearch aria-hidden="true" />
          <Form.Control
            type="search"
            aria-label="Search members"
            placeholder="Search members"
            value={searchTerm}
            onChange={(event) => changeSearch(event.target.value)}
          />
        </div>
        <SButton
          variant="outline-secondary"
          onClick={() => setDraftFilters(filters)}
        >
          <FaFilter aria-hidden="true" /> Filters
          {filterCount > 0 && ` (${filterCount})`}
        </SButton>
      </div>

      {loading && (
        <p className="mobile-members-loading" role="status">
          <Spinner as="span" animation="border" size="sm" aria-hidden="true" />{" "}
          Loading members…
        </p>
      )}
      {error && (
        <Alert variant="danger" role="alert">
          {error}
        </Alert>
      )}
      {!loading && !error && members.length === 0 && (
        <p className="mobile-members-empty">No members found.</p>
      )}
      {!error && members.length > 0 && (
        <>
          <ul
            className="mobile-member-list"
            aria-label="Members"
            aria-busy={loading}
          >
            {members.map((member) => (
              <MemberCard
                key={member.id}
                member={member}
                contributionYear={contributionYear}
                onView={onViewMember}
                highlighted={member.id === highlightedId}
                onEdit={openEditModal}
                onStatusChange={setPendingStatusChange}
              />
            ))}
          </ul>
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
        </>
      )}

      <Offcanvas
        show={draftFilters !== null}
        onHide={() => setDraftFilters(null)}
        placement="bottom"
        className="mobile-member-filters"
        aria-labelledby="mobile-member-filters-title"
      >
        <Offcanvas.Header closeButton>
          <Offcanvas.Title as="h2" id="mobile-member-filters-title">
            Filter members
          </Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <Form
            onSubmit={(event) => {
              event.preventDefault();
              applyFilters(draftFilters ?? filters);
              setDraftFilters(null);
            }}
          >
            <MemberFilterFields
              filters={draftFilters ?? filters}
              showLabels
              onChange={(name, value) =>
                setDraftFilters((previous) => ({ ...previous, [name]: value }))
              }
            />
            <div className="mobile-member-filter-actions">
              <SButton
                variant="outline-secondary"
                label="Clear filters"
                onClick={() => setDraftFilters(emptyMemberFilters)}
              />
              <SButton type="submit" label="Apply filters" />
            </div>
          </Form>
        </Offcanvas.Body>
      </Offcanvas>
    </section>
  );
}
