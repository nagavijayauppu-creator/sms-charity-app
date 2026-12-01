
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Spinner } from "react-bootstrap";
import publicService from "../../services/publicServices";
import TablePagination from "../shared/Pagination/TablePagination";

export default function ProgramsViewAll() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const navigate = useNavigate();
  const PAGE_SIZE = 9;

  useEffect(() => {
    let isMounted = true;

    const fetchPrograms = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await publicService.getPrograms();

        if (response?.success === false) {
          throw new Error(response.message || "Failed to fetch programs");
        }

        const programsList = Array.isArray(response?.data)
          ? response.data
          : [];

        if (isMounted) {
          setPrograms(programsList);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Unable to load programs."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPrograms();

    return () => {
      isMounted = false;
    };
  }, []);

  const totalPages = Math.ceil(programs.length / PAGE_SIZE);

  const displayedPrograms = programs.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  return (
    <section
      className="home-section home-section--tinted"
      aria-labelledby="programs-title"
    >
      <div className="home-wrap">
        <h2 id="programs-title">All Programs</h2>

        <div className="mb-4">
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={() => navigate("/")}
          >
            Back to Home
          </button>
        </div>

        {loading && (
          <div className="text-center">
            <Spinner size="sm" /> Loading programs...
          </div>
        )}

        {error && <Alert variant="danger">{error}</Alert>}

        {!loading && !error && programs.length === 0 && (
          <p className="text-center">No programs available currently.</p>
        )}

        {!loading && !error && programs.length > 0 && (
          <>
            <div className="programs-view-all-grid">
              {displayedPrograms.map((program) => (
                <article
                  key={program._id}
                  className="home-program-card"
                >
                  {program.image && (
                    <img
                      src={program.image}
                      alt={program.title || "Charity program"}
                      loading="lazy"
                      decoding="async"
                    />
                  )}

                  <div className="programs-view-all-content">
                    <h3>{program.title}</h3>

                    {program.description && (
                      <p>{program.description}</p>
                    )}

                    {program.location && (
                      <p>
                        <strong>Location:</strong> {program.location}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <TablePagination
                page={page}
                totalPages={totalPages}
                loading={loading}
                onPageChange={setPage}
                label="Programs pagination"
                itemsShown={displayedPrograms.length}
                totalItems={programs.length}
                itemLabel="programs"
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
