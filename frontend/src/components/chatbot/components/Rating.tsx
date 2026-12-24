import React, { useState } from "react";

type Props = {
  onRate: (rating: "up" | "down") => void;
  language?: "fr" | "en";
};

export default function Rating({ onRate, language = "fr" }: Props) {
  return (
    <div className="rating">
      <span className="rating-notice">
        {language === "fr"
          ? "Assistant SIHIA — ne partagez pas d'informations personnelles sensibles."
          : "SIHIA Assistant — do not share sensitive personal information."}
      </span>
    </div>
  );
}
