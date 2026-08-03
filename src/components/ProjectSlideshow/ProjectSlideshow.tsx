import { useRef, useState } from "react";
import { Icon } from "../Icon/Icon";
import { ImageModal } from "../ImageModal/ImageModal";
import { assetPath } from "../../utils/assetPath";
import "./ProjectSlideshow.css";

interface ProjectSlideshowProps {
  images: string[];
  title: string;
}

const SWIPE_THRESHOLD_PX = 40;

export function ProjectSlideshow({ images, title }: ProjectSlideshowProps) {
  const [index, setIndex] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const goPrev = () => setIndex((i) => (i - 1 + images.length) % images.length);
  const goNext = () => setIndex((i) => (i + 1) % images.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > SWIPE_THRESHOLD_PX) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  return (
    <div className="project-slideshow">
      <div
        className="project-slideshow__viewport"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          className="project-slideshow__image-button"
          onClick={() => setModalOpen(true)}
          aria-label={`Enlarge image ${index + 1} of ${images.length} for ${title}`}
        >
          <img
            className="project-slideshow__image"
            src={assetPath(`images/projects/${images[index]}`)}
            alt={`${title} — screenshot ${index + 1} of ${images.length}`}
            loading="lazy"
          />
        </button>

        {images.length > 1 && (
          <>
            <button
              type="button"
              className="project-slideshow__arrow project-slideshow__arrow--prev"
              onClick={goPrev}
              aria-label={`Previous image for ${title}`}
            >
              <Icon name="arrow-left" size={20} />
            </button>
            <button
              type="button"
              className="project-slideshow__arrow project-slideshow__arrow--next"
              onClick={goNext}
              aria-label={`Next image for ${title}`}
            >
              <Icon name="arrow-right" size={20} />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="project-slideshow__dots" role="tablist" aria-label={`${title} images`}>
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show image ${i + 1}`}
              className={
                "project-slideshow__dot" + (i === index ? " project-slideshow__dot--active" : "")
              }
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <ImageModal
          images={images}
          currentIndex={index}
          altPrefix={title}
          onClose={() => setModalOpen(false)}
          onNavigate={setIndex}
        />
      )}
    </div>
  );
}
