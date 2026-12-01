
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import publicService from "../../services/publicServices";
import SButton from "../shared/Button/Button";

export default function Gallery() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const fetchPrograms = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await publicService.getGallery();

        if (response?.success === false) {
          throw new Error(response.message || "Failed to load gallery.");
        }

        const galleryData = Array.isArray(response?.data)
          ? response.data
          : [];

        const imageItems = galleryData.filter(
          (item) =>
            item.resourceType === "image" &&
            typeof item.fileUrl === "string" &&
            item.fileUrl.trim() !== ""
        );

        if (isMounted) {
          setPrograms(imageItems);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Unable to load gallery."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchPrograms();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section
      id="gallery"
      className="home-section home-section--tinted"
      aria-labelledby="gallery-title"
    >
      <div className="home-wrap">
        <h2 id="gallery-title">Gallery</h2>

        {loading && <p className="text-center">Loading gallery...</p>}

        {error && <p className="text-center text-danger">{error}</p>}

        {!loading && !error && programs.length === 0 && (
          <p className="text-center">
            No gallery images available currently.
          </p>
        )}

        {!loading && !error && programs.length > 0 && (
          <>
            <ul
              className="home-gallery"
              tabIndex={0}
              aria-label="Gallery photos"
            >
              {programs.slice(0, 4).map((item, index) => (
                <li key={item._id || index}>
                  <img
                    src={item.fileUrl}
                    alt={item.title || item.programName || "Gallery photo"}
                    loading="lazy"
                    decoding="async"
                  />
                </li>
              ))}
            </ul>

            {programs.length > 4 && (
              <div className="text-center mt-4">
                <SButton
                  label="View More"
                  onClick={() => navigate("/gallery/all")}
                />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
