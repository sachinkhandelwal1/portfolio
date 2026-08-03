import { useEffect, useRef } from "react";
import { Icon } from "../Icon/Icon";
import { assetPath } from "../../utils/assetPath";
import "./ImageModal.css";

interface ImageModalProps {
  images: string[];
  currentIndex: number;
  altPrefix: string;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

export function ImageModal({
  images,
  currentIndex,
  altPrefix,
  onClose,
  onNavigate,
}: ImageModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") {
        onNavigate((currentIndex - 1 + images.length) % images.length);
      }
      if (e.key === "ArrowRight") {
        onNavigate((currentIndex + 1) % images.length);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [currentIndex, images.length, onClose, onNavigate]);

  const goPrev = () => onNavigate((currentIndex - 1 + images.length) % images.length);
  const goNext = () => onNavigate((currentIndex + 1) % images.length);

  return (
    <div
      className="image-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${altPrefix} — enlarged image`}
      onClick={onClose}
    >
      <button
        ref={closeButtonRef}
        type="button"
        className="image-modal__close"
        onClick={onClose}
        aria-label="Close enlarged image"
      >
        <Icon name="close" size={22} />
      </button>

      <button
        type="button"
        className="image-modal__nav image-modal__nav--prev"
        onClick={(e) => {
          e.stopPropagation();
          goPrev();
        }}
        aria-label="Previous image"
        disabled={images.length < 2}
      >
        <Icon name="arrow-left" size={24} />
      </button>

      <img
        className="image-modal__image"
        src={assetPath(`images/projects/${images[currentIndex]}`)}
        alt={`${altPrefix} — image ${currentIndex + 1} of ${images.length}`}
        onClick={(e) => e.stopPropagation()}
      />

      <button
        type="button"
        className="image-modal__nav image-modal__nav--next"
        onClick={(e) => {
          e.stopPropagation();
          goNext();
        }}
        aria-label="Next image"
        disabled={images.length < 2}
      >
        <Icon name="arrow-right" size={24} />
      </button>

      <p className="image-modal__counter">
        {currentIndex + 1} / {images.length}
      </p>
    </div>
  );
}
