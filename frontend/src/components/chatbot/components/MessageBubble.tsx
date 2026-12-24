import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ThumbsDown, ThumbsUp, Volume2 } from "lucide-react";
import { sanitizeBot } from "../lib/sanitize";

type Message = {
  id: string;
  role: "user" | "bot";
  html: string;
  sources?: ChatSource[];
  is_refusal?: boolean;
  has_contact_link?: boolean;
};

type ChatSource = {
  document_id: string;
  filename: string;
  page?: number | null;
  section?: string | null;
  score?: number;
  excerpt?: string;
};

function getTime(language: "fr" | "en") {
  return new Date().toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
}

function forceLinksToOpenInNewTab(html: string): string {
  if (!html || typeof window === "undefined") return html;

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const anchors = doc.querySelectorAll("a[href]");

    anchors.forEach((anchor) => {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    });

    // Re-sanitize après le round-trip DOMParser pour neutraliser tout mXSS
    return sanitizeBot(doc.body.innerHTML);
  } catch {
    return sanitizeBot(html);
  }
}

export default function MessageBubble({
  message,
  index = 0,
  onSpeak,
  language = "fr",
}: {
  message: Message;
  index?: number;
  isPinned?: boolean;
  onSpeak?: (html: string) => Promise<void>;
  language?: "fr" | "en";
}) {
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showDislikeModal, setShowDislikeModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState("");
  const [details, setDetails] = useState("");
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const isFr = language === "fr";
  const dislikeReasons = isFr
    ? [
        "Incorrect ou incomplet",
        "Ne correspond pas à ma demande",
        "Lenteur ou bugs",
        "Style ou ton",
        "Problème de sécurité ou juridique",
        "Autre",
      ]
    : [
        "Incorrect or incomplete",
        "Does not match my request",
        "Slow or buggy",
        "Style or tone",
        "Safety or legal issue",
        "Other",
      ];

  const messageHtml = useMemo(() => forceLinksToOpenInNewTab(message.html), [message.html]);

  function handleMessageLinksOpenInNewTab(e: React.MouseEvent<HTMLDivElement>) {
    if (typeof window === "undefined") return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
    if (!anchor) return;

    const href = anchor.getAttribute("href") || "";
    if (!href || href.startsWith("#")) return; // keep in-page anchors as-is

    e.preventDefault();
    try {
      // Use fully resolved href so relative links work too.
      window.open(anchor.href, "_blank", "noopener,noreferrer");
    } catch {
      // Fallback in case popup is blocked.
      window.location.href = anchor.href;
    }
  }

  function handleLike() {
    if (feedback === "like") {
      setFeedback(null);
      setFeedbackSubmitted(false);
      return;
    }
    setFeedback("like");
    setShowDislikeModal(false);
    setFeedbackSubmitted(true);
  }

  function handleDislike() {
    if (feedback === "dislike") {
      setFeedback(null);
      setFeedbackSubmitted(false);
      setShowDislikeModal(false);
      return;
    }
    setFeedback("dislike");
    setShowDislikeModal(true);
  }

  function submitDislikeFeedback() {
    setFeedbackSubmitted(true);
    setShowDislikeModal(false);
  }

  async function handleSpeak() {
    if (!onSpeak || isSpeaking) return;
    setIsSpeaking(true);
    try {
      await onSpeak(message.html);
    } catch {
      // ignore playback errors
    } finally {
      setIsSpeaking(false);
    }
  }

  return (
    <motion.div
      className={`message-row ${message.role}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
    >
      {message.role === "bot" && (
        <div className="bot-avatar-mini">
          <img src="/brand/sihia-icon.png" alt="" width={24} height={24} />
        </div>
      )}
      <div className={`message-bubble ${message.role}`}>
        <div
          dangerouslySetInnerHTML={{ __html: messageHtml }}
          onClick={handleMessageLinksOpenInNewTab}
        />
        <span className="msg-time">{getTime(language)}</span>
        {message.sources && message.sources.length > 0 && (
          <div className="message-sources">
            <small>Source</small>
            <ul>
              {message.sources.map((source, i) => (
                <li key={`${source.document_id}-${i}`} className="message-source-card">
                  <strong>
                    {source.filename}
                    {source.section ? ` — ${source.section}` : ""}
                  </strong>
                  {source.page ? <span> · p. {source.page}</span> : null}
                  {source.excerpt ? <p>{source.excerpt}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        )}
        {message.role === "bot" && message.id !== "b-init" && (
          <div
            className="message-feedback"
            aria-label={isFr ? "Feedback sur la réponse" : "Answer feedback"}
          >
            {onSpeak && (
              <button
                type="button"
                className={`feedback-btn ${isSpeaking ? "active" : ""}`}
                onClick={() => void handleSpeak()}
                disabled={isSpeaking}
                title={isFr ? "Écouter la réponse" : "Listen to the answer"}
                aria-label={isFr ? "Écouter la réponse" : "Listen to the answer"}
              >
                <Volume2 className="size-3.5" aria-hidden />
              </button>
            )}
            {feedback !== "dislike" && (
              <button
                type="button"
                className={`feedback-btn ${feedback === "like" ? "active like" : ""}`}
                onClick={handleLike}
                aria-pressed={feedback === "like"}
                title={isFr ? "Réponse utile" : "Helpful answer"}
              >
                <ThumbsUp className="size-3.5" aria-hidden />
              </button>
            )}
            {feedback !== "like" && (
              <button
                type="button"
                className={`feedback-btn ${feedback === "dislike" ? "active dislike" : ""}`}
                onClick={handleDislike}
                aria-pressed={feedback === "dislike"}
                title={isFr ? "Réponse non utile" : "Unhelpful answer"}
              >
                <ThumbsDown className="size-3.5" aria-hidden />
              </button>
            )}

            {feedbackSubmitted && (
              <div className="feedback-thanks" aria-live="polite">
                {isFr ? "Merci pour votre retour" : "Thank you for your feedback"}
              </div>
            )}
          </div>
        )}

        {showDislikeModal && (
          <div
            className="feedback-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={isFr ? "Partager le feedback" : "Share feedback"}
          >
            <div className="feedback-modal">
              <div className="feedback-modal-header">
                <h3>{isFr ? "Partager le feedback" : "Share feedback"}</h3>
                <button
                  type="button"
                  className="feedback-modal-close"
                  onClick={() => setShowDislikeModal(false)}
                  aria-label={isFr ? "Fermer" : "Close"}
                >
                  ×
                </button>
              </div>

              <div className="feedback-reasons">
                {dislikeReasons.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className={`feedback-reason-chip ${selectedReason === reason ? "active" : ""}`}
                    onClick={() => setSelectedReason(reason)}
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <textarea
                className="feedback-textarea"
                rows={3}
                placeholder={
                  isFr ? "Partager des informations (facultatif)" : "Share details (optional)"
                }
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />

              <div className="feedback-modal-actions">
                <button
                  type="button"
                  className="feedback-send-btn"
                  onClick={submitDislikeFeedback}
                  disabled={selectedReason.trim().length === 0 && details.trim().length === 0}
                >
                  {isFr ? "Envoyer" : "Send"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
