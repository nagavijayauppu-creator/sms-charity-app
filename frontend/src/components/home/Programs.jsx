
import React, { useEffect, useState } from "react";
import { Alert, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import publicService from "../../services/publicServices";
import SButton from "../shared/Button/Button";

export default function Programs() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const fetchPrograms = async () => {
      try {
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

  return (
    <section
      id="programs"
      className="home-section home-section--tinted"
      aria-labelledby="programs-title"
    >
      <div className="home-wrap">
        <h2 id="programs-title">Our Programs</h2>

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
            <div className="home-program-grid">
              {programs.slice(0, 3).map((program) => (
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

                  <h3>{program.title}</h3>
                </article>
              ))}
            </div>

            {programs.length > 3 && (
              <div className="text-center mt-4">
                <SButton
                  label="View More"
                  onClick={() => navigate("/programs/all")}
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
