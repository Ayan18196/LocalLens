import { useState } from "react";
import { categoryLabel } from "../utils/format.js";


export default function ExperienceImage({ experience, className = "" }) {
  const [failed, setFailed] = useState(false);
  const { imageUrl, title, category } = experience;

  if (imageUrl && !failed) {
    return (
      <img className={`exp-image ${className}`} src={imageUrl} alt={title} loading="lazy" onError={() => setFailed(true)} />
    );
  }
  return (
    <div className={`exp-image exp-art exp-art-${category || "other"} ${className}`} role="img" aria-label={title}>
      <span>{categoryLabel(category)}</span>
    </div>
  );
}