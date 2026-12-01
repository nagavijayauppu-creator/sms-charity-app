
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import publicService from "../../services/publicServices";
import TablePagination from "../shared/Pagination/TablePagination";

export default function GalleryViewAll() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const navigate = useNavigate();
  const PAGE_SIZE = 9;

  useEffect(() => {
    let isMounted = true;

    const fetchGallery = async () => {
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

    fetchGallery();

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
      id="gallery"
      className="home-section home-section--tinted"
      aria-labelledby="gallery-title"
    >
      <div className="home-wrap">
        <h2 id="gallery-title">Gallery</h2>

        <div className="mb-3">
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={() => navigate(-1)}
          >
            Back to Gallery
          </button>
        </div>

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
              className="home-gallery gallery-view-all"
              tabIndex={0}
              aria-label="Gallery photos"
            >
              {displayedPrograms.map((item, index) => (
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

            {totalPages > 1 && (
              <TablePagination
                page={page}
                totalPages={totalPages}
                loading={loading}
                onPageChange={setPage}
                label="Gallery pagination"
                itemsShown={displayedPrograms.length}
                totalItems={programs.length}
                itemLabel="images"
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
