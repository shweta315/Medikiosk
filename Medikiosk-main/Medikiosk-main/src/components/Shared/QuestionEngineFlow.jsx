import { useEffect, useMemo, useState } from "react";
import {
  startInterview,
  getNextQuestion,
  answerQuestion,
  goBack,
  isComplete,
  getProgress,
  toIntakeFields,
  getComplaintLabel,
  getComplaintIcon,
  COMMON_COMPLAINT_OPTIONS,
  startAyushInterview,
} from "../../services/questionEngine.js";
import { matchComplaint } from "../../services/intentMatcher.js";

// ---------------------------------------------------------------------------
// STEP 3 — Shared adaptive question flow UI.
//
// ONE component used by both Kiosk and Online Patient modes to drive the
// data-driven question engine. Kiosk and Online pass their own className/
// density via `dense` but share identical question logic, entry methods
// (common complaint buttons + free text), branching, back-navigation and
// completion handling.
// ---------------------------------------------------------------------------
export default function QuestionEngineFlow({ lang = "en", dense = false, consultationType = "GENERAL", onComplete }) {
  const [complaintId, setComplaintId] = useState(null);
  const [state, setState] = useState(null);
  const [freeText, setFreeText] = useState("");
  const [unrecognized, setUnrecognized] = useState(false);

  const currentQuestion = useMemo(
    () => (state ? getNextQuestion(state, lang) : null),
    [state, lang]
  );
  const progress = useMemo(() => (state ? getProgress(state) : null), [state]);
  const complete = useMemo(() => (state ? isComplete(state) : false), [state]);

  const beginComplaint = (id) => {
    const initialState = startInterview(id);
    if (!initialState) return;
    setComplaintId(id);
    setState(initialState);
    setUnrecognized(false);
  };

  const beginAyush = () => {
    const initialState = startAyushInterview();
    if (!initialState) return;
    setComplaintId("ayurveda_assessment");
    setState(initialState);
    setUnrecognized(false);
  };
  useEffect(() => {
    if (consultationType === "AYURVEDA" && !state && !complaintId) beginAyush();
  }, [consultationType, state, complaintId]);

  const submitFreeText = () => {
    const match = matchComplaint(freeText);
    if (match) {
      beginComplaint(match.complaintId);
    } else {
      setUnrecognized(true);
    }
  };

  const handleAnswer = (value) => {
    if (!state || !currentQuestion) return;
    setState((current) => answerQuestion(current, currentQuestion.id, value, lang));
  };

  const handleBack = () => {
    if (!state) return;
    if (Object.keys(state.answers).length === 0) {
      // No answers yet on this complaint — go back to complaint selection.
      setComplaintId(null);
      setState(null);
      return;
    }
    setState((current) => goBack(current));
  };

  const handleFinish = () => {
    if (!state || !onComplete) return;
    const intakeFields = toIntakeFields(state, lang);
    onComplete({ complaintId, intakeFields });
  };

  // ---- Entry: complaint selection / free text ----------------------------
  if (!complaintId) {
    if (consultationType === "AYURVEDA") return <div className="qe-entry"><p className="muted-line">Preparing the AYUSH assessment…</p></div>;
    return (
      <div className={dense ? "qe-entry qe-entry-dense" : "qe-entry"}>
        <div className="qe-freetext">
          <label className="large-field">
            <span>Type or describe your main concern</span>
            <input
              value={freeText}
              placeholder="e.g. I have chest pain / mujhe bukhar hai"
              onChange={(e) => {
                setFreeText(e.target.value);
                setUnrecognized(false);
              }}
            />
          </label>
          <button className="btn btn-primary btn-sm" onClick={submitFreeText} disabled={!freeText.trim()}>
            Continue →
          </button>
          {unrecognized && (
            <p className="qe-unrecognized">
              I couldn't identify the main concern. Please choose from the common complaints below.
            </p>
          )}
        </div>
        <div className="qe-common-picker">
          <span className="qe-common-picker-label">Common complaints</span>
          <div className="tap-grid">
            {COMMON_COMPLAINT_OPTIONS.map((id) => (
              <button
                type="button"
                key={id}
                className="qe-tap"
                onClick={() => beginComplaint(id)}
              >
                {getComplaintIcon(id)} {getComplaintLabel(id, lang)}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---- Interview complete --------------------------------------------------
  if (complete && !currentQuestion) {
    return (
      <div className="qe-complete">
        <p className="qe-complete-summary">
          Clinical interview complete for <strong>{getComplaintLabel(complaintId, lang)}</strong>.
        </p>
        <div className="row kiosk-nav">
          <button className="btn-ghost btn-sm" onClick={handleBack}>← Back</button>
          <button className="btn btn-primary" onClick={handleFinish}>Continue ➔</button>
        </div>
      </div>
    );
  }

  // ---- Active question ------------------------------------------------------
  if (!currentQuestion) return null;

  return (
    <div className="qe-question-wrap">
      <div className="qe-progress">
        <span>Clinical Interview</span>
        <span>
          Question {progress.answered + 1} of {progress.total} · {progress.percent}%
        </span>
      </div>
      <QuestionRenderer key={currentQuestion.id} question={currentQuestion} onAnswer={handleAnswer} />
      <footer className="terminal-footer">
        <button className="btn btn-ghost" onClick={handleBack}>← Back</button>
      </footer>
    </div>
  );
}

function QuestionRenderer({ question, onAnswer }) {
  const [multiSelection, setMultiSelection] = useState([]);
  const [textValue, setTextValue] = useState("");

  if (question.type === "yes_no") {
    return (
      <section className="terminal-question">
        <h2>{question.text}</h2>
        <div className="tap-grid">
          <button type="button" className="qe-tap" onClick={() => onAnswer(true)}>YES</button>
          <button type="button" className="qe-tap" onClick={() => onAnswer(false)}>NO</button>
        </div>
      </section>
    );
  }

  if (question.type === "single_choice" || question.type === "scale" || question.type === "body_location") {
    return (
      <section className="terminal-question">
        <h2>{question.text}</h2>
        <div className="tap-grid">
          {question.options.map((opt) => (
            <button type="button" key={opt.id} className="qe-tap" onClick={() => onAnswer(opt.id)}>
              {opt.label}
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (question.type === "multi_choice") {
    const toggle = (id) => {
      setMultiSelection((current) => {
        const exclusiveOpt = question.options.find((o) => o.exclusive);
        if (exclusiveOpt && id === exclusiveOpt.id) return [id];
        const withoutExclusive = current.filter((x) => x !== exclusiveOpt?.id);
        return withoutExclusive.includes(id)
          ? withoutExclusive.filter((x) => x !== id)
          : [...withoutExclusive, id];
      });
    };
    return (
      <section className="terminal-question">
        <h2>{question.text}</h2>
        <div className="tap-grid">
          {question.options.map((opt) => (
            <button
              type="button"
              key={opt.id}
              className={multiSelection.includes(opt.id) ? "qe-tap active" : "qe-tap"}
              onClick={() => toggle(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!multiSelection.length && question.required}
          onClick={() => onAnswer(multiSelection)}
        >
          Continue →
        </button>
      </section>
    );
  }

  // text / number / duration
  return (
    <section className="terminal-question">
      <h2>{question.text}</h2>
      <label className="large-field">
        <input
          value={textValue}
          inputMode={question.type === "number" ? "numeric" : "text"}
          onChange={(e) => setTextValue(e.target.value)}
        />
      </label>
      <div className="row">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onAnswer(textValue)}>
          Continue →
        </button>
        {!question.required && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => onAnswer("")}>
            Skip
          </button>
        )}
      </div>
    </section>
  );
}
