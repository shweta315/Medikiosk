import { useMemo, useState } from "react";
import { useDemo } from "../../context/DemoContext.jsx";
import { SPECIALISTS } from "../../data/specialists.js";
import { useEscapeToClose } from "../../hooks/useEscapeToClose.js";

import PatientSearch from "../Shared/PatientSearch.jsx";
const RANK = { HIGH: 0, MEDIUM: 1, NORMAL: 2 };
const QUEUE_STATUSES = ["ASSIGNED", "IN_CONSULTATION"];


function isAyush(patient) {
  return patient.careCategory === "AYURVEDA" || patient.department === "Ayurveda / Kayachikitsa" || (patient.mode || "").toLowerCase().includes("ayurveda") || (patient.mode || "").toLowerCase().includes("ayush");
}

// Documents can arrive as plain strings (patient.documents) or as richer
// objects under patient.docs with either .fileName or .name — normalize
// without inventing anything that wasn't actually captured.
function documentNames(patient) {
  const fromDocuments = patient.documents || [];
  const fromDocs = (patient.docs || []).map((d) => (typeof d === "string" ? d : d.fileName || d.name)).filter(Boolean);
  return [...new Set([...fromDocuments, ...fromDocs])];
}

export default function DoctorPortal() {
  const { setActivePortal, cases, updateCase, currentUser, hospitals, logoutStaff, staff } = useDemo();
  const myHospital = hospitals.find((h) => h.hospitalId === currentUser?.hospitalId);
  // Step 1 — the underlying clinical demo directory (SPECIALISTS) is
  // untouched; we default the "viewing as" selector to the logged-in
  // doctor's own name where it matches a known specialist, otherwise fall
  // back to the existing default so the demo case data keeps working.
  const selectedDoctor = currentUser?.name || "Doctor";
  const doctorStaff = staff.find((s) => s.id === currentUser?.userId);
  const doctorInfo = SPECIALISTS.find((s) => s.id === currentUser?.userId) || (doctorStaff ? { name: doctorStaff.name, department: doctorStaff.specialization || "General Medicine" } : null);

  const returnHome = () => { logoutStaff(); setActivePortal(null); };
  const myCases = useMemo(() => cases.filter((c) => (c.hospitalId || "H001") === currentUser?.hospitalId && c.assignedDoctorId === currentUser?.userId), [cases, currentUser]);
  const activeQueue = useMemo(() => myCases.filter((c) => QUEUE_STATUSES.includes(c.status)).sort((a, b) => (RANK[a.priority] ?? 3) - (RANK[b.priority] ?? 3)), [myCases]);
  const completed = useMemo(() => myCases.filter((c) => c.status === "CONSULTATION_COMPLETED"), [myCases]);
  const waitingCount = myCases.filter((c) => c.status === "ASSIGNED").length;
  const highCount = activeQueue.filter((c) => c.priority === "HIGH").length;
  
  const handleSearchSelect = (row) => {
    if (!row) return;
    setOpenId(row.id);
    if (row.status === "CONSULTATION_COMPLETED") setFilter("completed");
  };

  const [filter, setFilter] = useState("all");
  const list = filter === "completed" ? completed
    : filter === "high" ? activeQueue.filter((c) => c.priority === "HIGH")
    : filter === "waiting" ? activeQueue.filter((c) => c.status === "ASSIGNED")
    : filter === "consultation" ? activeQueue.filter((c) => c.status === "IN_CONSULTATION")
    : [...activeQueue, ...completed];

  const [openId, setOpenId] = useState(null);
  const patient = myCases.find((c) => c.id === openId) || null;

  const filterTabs = (
    <nav className="hospital-tabs doctor-filter-tabs">
      {[["all", "All"], ["high", "High"], ["waiting", "Waiting"], ["consultation", "In Consult"], ["completed", "Completed"]].map(([id, label]) => (
        <button key={id} className={filter === id ? "active" : ""} onClick={() => setFilter(id)}>{label}</button>
      ))}
    </nav>
  );

  return (
    <main className="physician">
      <header className="physician-header">
        <div>
          <strong>MEDIKIOSK</strong><span>— Physician Workstation</span>
          <small>{doctorInfo ? `${doctorInfo.name} | ${doctorInfo.department}` : selectedDoctor}{myHospital ? ` · ${myHospital.hospitalName} (${myHospital.hospitalId})` : ""}</small>
        </div>
        <div className="doctor-switcher">
          <span className="human-loop-note">Signed in doctor: <b>{selectedDoctor}</b></span>
          <button className="btn btn-outline btn-sm" onClick={returnHome}>Log Out</button>
        </div>
      </header>

      <section className="metric-grid">
        <div className="metric"><strong>{activeQueue.length}</strong><span>Assigned Today</span></div>
        <div className="metric"><strong>{highCount}</strong><span>High Priority</span>{highCount > 0 && <small>🔴 RED FLAGS</small>}</div>
        <div className="metric"><strong>{waitingCount}</strong><span>Waiting</span></div>
        <div className="metric"><strong>{completed.length}</strong><span>Completed</span></div>
      </section>
            <PatientSearch records={myCases} onSelect={handleSearchSelect} placeholder="Search your patients by name, ID or mobile…" />

      {patient ? (
        <div className="physician-layout">
          <aside className="physician-queue">
            <div className="queue-title"><strong>My Patient Queue</strong><span>{activeQueue.length} assigned</span></div>
            {filterTabs}
            {list.length === 0 && <p className="muted-line queue-empty-inline">No cases in this filter.</p>}
            {list.map((x) => (
              <button key={x.id} className={"physician-queue-item " + (patient.id === x.id ? "selected" : "")} onClick={() => setOpenId(x.id)}>
                <b>{icon(x.priority)} {x.name}</b>
                <span>{x.age}{x.gender?.[0]} · {x.complaint} ({x.duration})</span>
                <small>{statusLabel(x.status)}</small>
              </button>
            ))}
          </aside>
          <CaseWorkspace key={patient.id} patient={patient} updateCase={updateCase} onReturnToQueue={() => setOpenId(null)} cases={cases} currentUser={currentUser} />
        </div>
      ) : (
        <div className="physician-empty">
          {myCases.length === 0 ? (
            <>
              <h1>No assigned patients</h1>
              <p>New cases assigned by the hospital to {selectedDoctor} will appear here.</p>
              <button className="btn btn-primary" onClick={() => setActivePortal("triage")}>Open Hospital Triage</button>
            </>
          ) : (
            <>
              <h1>Physician Workstation</h1>
              <p>Select a patient from the queue below to open their clinical case workspace.</p>
              <div className="physician-queue home-queue">
                {filterTabs}
                {list.length === 0 && <p className="muted-line">No cases in this filter.</p>}
                {list.map((x) => (
                  <button key={x.id} className="physician-queue-item" onClick={() => setOpenId(x.id)}>
                    <b>{icon(x.priority)} {x.name}</b>
                    <span>{x.age}{x.gender?.[0]} · {x.complaint} ({x.duration})</span>
                    <small>{statusLabel(x.status)}</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}

function icon(v) { return v === "HIGH" ? "🔴" : v === "MEDIUM" ? "🟡" : "🟢"; }
function statusLabel(status) {
  if (status === "CONSULTATION_COMPLETED") return "✓ Completed";
  if (status === "IN_CONSULTATION") return "● In Consultation";
  return "Status: Assigned";
}

function Priority({ patient }) {
  return <span className={"doctor-priority " + (patient.priority === "HIGH" ? "high" : patient.priority === "MEDIUM" ? "medium" : "normal")}>
    {icon(patient.priority)} {patient.priority === "HIGH" ? "HIGH PRIORITY" : `${patient.priority || "NORMAL"} PRIORITY`}
  </span>;
}

function Box({ title, children }) { return <article className="clinical-box"><h2>{title}</h2>{children}</article>; }

function CaseWorkspace({ patient, updateCase, onReturnToQueue, cases, currentUser }) {
  const ayush = isAyush(patient);
  const [editing, setEditing] = useState(false);
  const [sources, setSources] = useState(false);
  const [severity, setSeverity] = useState(patient.doctorVerified?.severity || patient.symptoms?.painLevel || patient.severity || "Not provided");
  const [medicationNote, setMedicationNote] = useState(patient.doctorVerified?.medicationNote || (patient.medications || []).join(", ") || "Not provided");
  const [vaidyaNote, setVaidyaNote] = useState(patient.doctorVerified?.vaidyaNote || "");
  const [notice, setNotice] = useState("");
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  useEscapeToClose(sources || confirmFinalize || showHistory, () => { setSources(false); setConfirmFinalize(false); setShowHistory(false); });

  const [consult, setConsult] = useState(() => {
    const existing = patient.consultation || {};
    return {
      ...existing,
      description: existing.description || existing.plan || "",
      medications: Array.isArray(existing.medications) ? existing.medications : [],
    };
  });

  const saveVerification = () => {
    updateCase(patient.id, { doctorVerified: ayush ? { vaidyaNote } : { severity, medicationNote } });
    setEditing(false);
    setNotice("✓ Doctor verification saved.");
    window.setTimeout(() => setNotice(""), 3000);
  };

  const startConsultation = () => {
    const current = cases.find((c) => c.id === patient.id);
    if (!current || current.assignedDoctorId !== currentUser?.userId) { setNotice("This case is not assigned to the signed-in doctor."); return; }
    if (current.status !== "ASSIGNED") return;
    updateCase(patient.id, { status: "IN_CONSULTATION", consultationStartedAt: new Date().toISOString() });
  };

  // Finalizing is a deliberate, confirmed action — see Step 7 completion
  // lock. Clicking "Complete Consultation" opens a confirmation panel
  // rather than immediately writing CONSULTATION_COMPLETED.
  const requestFinalize = () => {
    // All consultation fields are optional. The doctor may complete the
    // consultation with only the information they choose to record.
    setConfirmFinalize(true);
  };

  const saveConsultationDraft = () => {
    updateCase(patient.id, {
      consultation: {
        ...(patient.consultation || {}),
        ...consult,
        plan: consult.description || "",
        source: "DOCTOR",
      },
    });
    setNotice("✓ Consultation draft saved.");
    window.setTimeout(() => setNotice(""), 2500);
    onReturnToQueue();
  };

  const completeConsultation = () => {
    const current = cases.find((c) => c.id === patient.id);
    if (!current || current.assignedDoctorId !== currentUser?.userId || current.status === "CONSULTATION_COMPLETED") { setNotice("Consultation is already completed or not assigned to this doctor."); setConfirmFinalize(false); return; }
    updateCase(patient.id, {
      status: "CONSULTATION_COMPLETED",
      consultation: {
        ...(current.consultation || {}),
        ...consult,
        plan: consult.description || "",
        source: "DOCTOR",
        completedAt: new Date().toISOString(),
      },
    });
    setConfirmFinalize(false);
    setNotice(`✓ Consultation completed for ${patient.name}.`);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const docs = documentNames(patient);
  const ayushInfo = patient.ayushData || patient.ayush || {};
  const prakriti = ayushInfo.prakritiTraits || ayushInfo.prakriti || "Not discussed";
  const vikriti = ayushInfo.vikritiImbalance || ayushInfo.vikriti || "Not discussed";
  const ahara = ayushInfo.aharaShakti || ayushInfo.ahara || "Not discussed";
  const satva = ayushInfo.satva || "Not discussed";
  const nidra = ayushInfo.nidra || "Not discussed";
  const ayushStatus = ayushInfo.dashavidhaStatus || ayushInfo.completed || "Completed";

  return (
    <section className="history">
      <div className="history-banner">
        <div>
          <span className="landing-eyebrow">CASE WORKSPACE</span>
          <h1>{patient.name.toUpperCase()}</h1>
          <p>{patient.age} Yrs | {patient.gender} | Case ID: {patient.id}</p>
          <p>Department: {patient.department || "General OPD"} · Assigned: {patient.assignedDoctor || patient.doctor || "—"}</p>
        </div>
        <div>
          <Priority patient={patient} />
        <div className="review-detail-block"><div className="review-detail"><span>Assigned by</span><b>{patient.assignedBy ? `${patient.assignedBy.adminNumber || patient.assignedBy.id} · ${patient.assignedBy.name}` : (patient.approvedBy ? `${patient.approvedBy.adminNumber || patient.approvedBy.id} · ${patient.approvedBy.name}` : "Hospital Admin")}</b></div><div className="review-detail"><span>Assigned time</span><b>{patient.assignedAt ? new Date(patient.assignedAt).toLocaleString() : "Not recorded"}</b></div></div>
          <p className="history-source">{patient.sourceChannel === "MOBILE" ? "📱 Mobile Intake" : "🖥 Kiosk Intake"}</p>
        </div>
      </div>

      <MiniPipeline status={patient.status} />

      <div className="ai-summary-banner">
        <b>AI-ASSISTED SUMMARY</b>
        <span>Prepared from patient-provided information and attached records.</span>
        <div className="ai-summary-badges">
          <span className="badge-source">✓ Source-linked</span>
          {patient.doctorVerified ? <span className="badge-verified">✓ Doctor Verified</span> : <span className="badge-warn">⚠ Doctor verification required</span>}
        </div>
      </div>

      {ayush ? (
        <div className="clinical-grid">
          <Box title="Dashavidha Pariksha Findings">
            <p className="major-value">{patient.complaint}</p>
            <p>Chronicity: {patient.duration}</p>
            <ul>
              <li>Prakriti (Constitution): {prakriti}</li>
              <li>Vikriti (Current Imbalance): {vikriti}</li>
            </ul>
          </Box>
          <Box title="Ahara Shakti (Agni) & Satva">
            <p>Digestive Capacity: <b>{ahara}</b></p>
            <p>Satva (Mental Resilience): <b>{satva}</b></p>
            <p>Nidra (Sleep Pattern): <b>{nidra}</b></p>
            <span className="ocr-tag">Dashavidha Pariksha: {ayushStatus}</span>
          </Box>
          <Box title="Assessment Notice">
            <div className="routine-alert">ℹ️ Assessment information collected for physician evaluation.</div>
            <p>Qualitative Ayurvedic findings above are for clinical reference; no automated diagnosis is inferred from this data.</p>
          </Box>
          <Box title="Vaidya Clinical Notes">
            {editing ? <textarea placeholder="Enter Vaidya clinical notes and treatment plan…" value={vaidyaNote} onChange={(e) => setVaidyaNote(e.target.value)} />
              : <p>{patient.doctorVerified?.vaidyaNote || vaidyaNote || "No Vaidya notes recorded yet — select Edit Summary to add."}</p>}
          </Box>
        </div>
      ) : (
        <div className="clinical-grid">
          <Box title="Chief Complaint & Present Illness">
            <p className="major-value">{patient.complaint || "Not provided"} — {patient.duration || "Not provided"}</p>
            <p>Pain Severity: {editing ? <input value={severity} onChange={(e) => setSeverity(e.target.value)} /> : (patient.doctorVerified?.severity || severity)} <button className="link-source" onClick={() => setSources(true)}>View Source</button></p>
            <ul>
              <li>✓ Dyspnea / Shortness of Breath: {patient.breathlessness ? "Yes" : "No"}</li>
              <li>✓ Diaphoresis / Excessive Sweating: {patient.sweating ? "Yes" : "No"}</li>
            </ul>
          </Box>
          <Box title="Past History & Allergies">
            <p>Medical History: <b>{patient.history?.length ? patient.history.join(", ") : "Not provided"}</b></p>
            <div className="allergy-warning">⚠ {patient.allergies?.length ? patient.allergies.join(", ") : "No known allergies"}</div>
          </Box>
          <Box title="Medications">
            <p>{editing ? <textarea value={medicationNote} onChange={(e) => setMedicationNote(e.target.value)} /> : (patient.doctorVerified?.medicationNote || medicationNote)}</p>
            <span className="ocr-tag">Requires clinical verification</span>{" "}
            <button className="link-source" onClick={() => setSources(true)}>View Source</button>
          </Box>
          <Box title="Safety Status">
            {patient.priority === "HIGH" ? <>
              <div className="emergency-alert">🔴 Potential emergency symptoms detected.</div>
              {patient.redFlags?.length > 0 && <ul>{patient.redFlags.map((f) => <li key={f}>✓ {f}</li>)}</ul>}
              <p>Immediate clinical assessment recommended.</p>
            </> : <>
              <div className="routine-alert">Clinical priority: {patient.priority || "NORMAL"}</div>
              <p>Continue assessment according to clinical judgement.</p>
            </>}
          </Box>
        </div>
      )}

      <Box title="Medical Documents">
        {docs.length ? <ul className="doc-list">{docs.map((name) => <li key={name}>📄 {name}</li>)}</ul> : <p className="muted-line">No documents attached.</p>}
      </Box>

      <footer className="physician-actions">
        {notice && <span className="workspace-notice">{notice}</span>}
        {patient.status !== "CONSULTATION_COMPLETED" && (
          <button className="btn btn-outline" onClick={() => (editing ? saveVerification() : setEditing(true))}>
            ✏️ {editing ? "Save Verification" : "Edit / Confirm Summary"}
          </button>
        )}
        {!ayush && <button className="btn btn-outline" onClick={() => setSources(true)}>🔍 View Raw Sources</button>}
        {patient.status === "ASSIGNED" && <button className="btn btn-primary" onClick={startConsultation}>▶ Start Consultation</button>}
        {patient.status === "CONSULTATION_COMPLETED" && <span className="confirmed-status">✓ Finalized — Doctor Verified</span>}
        {(patient.status === "ASSIGNED" || patient.status === "CONSULTATION_COMPLETED") && <button className="btn btn-outline" onClick={onReturnToQueue}>← Return to Queue</button>}
        {patient.status === "CONSULTATION_COMPLETED" && <button className="btn btn-outline" onClick={() => setShowHistory(true)}>📚 View Patient History</button>}
      </footer>

      {patient.status === "IN_CONSULTATION" && (
        <ConsultationForm
          ayush={ayush}
          consult={consult}
          setConsult={setConsult}
          onComplete={requestFinalize}
          onSaveDraft={saveConsultationDraft}
          onCancel={onReturnToQueue}
        />
      )}

      {patient.status === "CONSULTATION_COMPLETED" && (
        <>
          <Box title="✓ Doctor Verified — Final Clinical Record">
            <div className="review-detail"><span>Chief Complaint</span><b>{patient.complaint || "Not provided"}{patient.duration ? ` — ${patient.duration}` : ""}</b></div>
            <div className="review-detail"><span>Clinical Assessment</span><b>{patient.consultation?.assessment || "Not provided"}</b></div>
            <div className="review-detail"><span>{ayush ? "Ayurvedic Diagnosis / Impression" : "Diagnosis / Impression"}</span><b>{patient.consultation?.diagnosis || "Not provided"}</b></div>
            <div className="review-detail"><span>Description / Management Plan</span><b>{patient.consultation?.description || patient.consultation?.plan || "Not provided"}</b></div>
            {Array.isArray(patient.consultation?.medications) && patient.consultation.medications.length > 0 && (
              <div className="review-detail medication-record-detail">
                <span>Active Formulations &amp; Medications</span>
                <div className="completed-medication-list">
                  {patient.consultation.medications.filter((med) => med && Object.values(med).some((value) => value && value !== "DOCTOR")).map((med, index) => (
                    <div className="completed-medication-item" key={`${patient.id}-completed-med-${index}`}>
                      <b>{med.name || "Medicine / formulation not specified"}</b>
                      <small>{[med.dose, med.frequency, med.duration, med.instructions].filter(Boolean).join(" · ") || "Details not provided"}</small>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {patient.allergies?.length > 0 && patient.allergies[0] !== "Not discussed" && (
              <div className="review-detail"><span>Known Allergy</span><b className="allergy">⚠ {patient.allergies.join(", ")}</b></div>
            )}
            <div className="review-detail"><span>Status</span><b>Doctor Verified</b></div>
          </Box>
          <FollowUpCard consultation={patient.consultation} />
          <div className="continuity-flow">
            <span>Intake</span><em>→</em><span>Consultation</span><em>→</em><span>Verified Record</span><em>→</em><span>Future Visit</span><em>→</em><span>Previous History Available</span>
          </div>
        </>
      )}

      {sources && <Sources patient={patient} close={() => setSources(false)} />}
      {confirmFinalize && (
        <FinalizeConfirm patient={patient} onCancel={() => setConfirmFinalize(false)} onConfirm={completeConsultation} />
      )}
      {showHistory && (
        <PatientHistoryModal patient={patient} cases={cases} close={() => setShowHistory(false)} />
      )}
    </section>
  );
}

// Step 7 — explicit confirmation before a consultation is finalized, so a
// doctor cannot lock in the clinical record by accident.
function FinalizeConfirm({ patient, onCancel, onConfirm }) {
  return (
    <div className="overlay"><section className="modal" role="dialog" aria-modal="true">
      <button className="modal-close" onClick={onCancel} aria-label="Close dialog">×</button>
      <h2>Complete this consultation?</h2>
      <div className="review-detail"><span>Patient</span><b>{patient.name}</b></div>
      <div className="review-detail"><span>Doctor</span><b>{patient.assignedDoctor || patient.doctor || "—"}</b></div>
      <div className="review-detail"><span>Department</span><b>{patient.department || "General OPD"}</b></div>
      <div className="review-detail"><span>Current status</span><b>IN_CONSULTATION</b></div>
      <p className="human-loop-note">Once finalized, this consultation becomes part of the patient's permanent history and cannot be casually edited.</p>
      <div className="review-actions">
        <button className="btn btn-outline" onClick={onCancel}>← Back to Consultation</button>
        <button className="btn btn-primary" onClick={onConfirm}>✓ Finalize Consultation</button>
      </div>
    </section></div>
  );
}

// Step 7 — follow-up is shown only when the doctor actually entered it in
// Step 6's consultation form. No follow-up date is ever invented.
function FollowUpCard({ consultation }) {
  const hasFollowUp = Boolean(consultation?.followUpDate);
  return (
    <Box title="Next Follow-up">
      {hasFollowUp ? (
        <>
          <div className="review-detail"><span>Date</span><b>{consultation.followUpDate}</b></div>
          {consultation.followUpInstruction && <div className="review-detail"><span>Instruction</span><b>{consultation.followUpInstruction}</b></div>}
        </>
      ) : (
        <p className="muted-line">No follow-up scheduled.</p>
      )}
    </Box>
  );
}

// Step 7 — chronological patient history built from the same `cases` array
// already held in DemoContext. No second patient/case model, no fabricated
// visits: only entries that already exist for this patient's name.
function PatientHistoryModal({ patient, cases, close }) {
  const stableId = patient.patientId || patient.mobile || patient.abhaId || patient.id;
  const visits = (cases || [])
    .filter((c) => (c.patientId || c.mobile || c.abhaId || c.id) === stableId)
    .filter((c) => c.status === "CONSULTATION_COMPLETED" || c.id === patient.id)
    .sort((a, b) => new Date(b.consultation?.completedAt || 0) - new Date(a.consultation?.completedAt || 0));
  const [openId, setOpenId] = useState(patient.id);

  return (
    <div className="overlay"><section className="modal review-modal" role="dialog" aria-modal="true">
      <button className="modal-close" onClick={close} aria-label="Close dialog">×</button>
      <h2>Patient History — {patient.name}</h2>
      {visits.length <= 1 ? (
        <p className="muted-line">First recorded consultation for this patient in the system.</p>
      ) : (
        <p className="human-loop-note">{visits.length} visits on record. Previous medical history remains available for continuity of care.</p>
      )}
      <div className="visit-timeline">
        {visits.map((visit) => {
          const isOpen = openId === visit.id;
          const isAyushVisit = isAyush(visit);
          return (
            <article className="visit-entry" key={visit.id}>
              <button className="visit-entry-head" onClick={() => setOpenId(isOpen ? null : visit.id)}>
                <span>{isOpen ? "▼" : "▶"}</span>
                <div>
                  <b>{isAyushVisit ? "🌿 " : ""}{visit.department || "General OPD"} Consultation</b>
                  <small>{visit.complaint || "Not provided"} · {visit.assignedDoctor || visit.doctor || "—"}</small>
                </div>
                <span className={visit.status === "CONSULTATION_COMPLETED" ? "confirmed-status" : "badge-warn"}>
                  {visit.status === "CONSULTATION_COMPLETED" ? "✓ Completed" : statusLabel(visit.status)}
                </span>
              </button>
              {isOpen && (
                <div className="visit-entry-body">
                  <div className="review-detail"><span>Date</span><b>{visit.consultation?.completedAt ? new Date(visit.consultation.completedAt).toLocaleDateString() : "In progress"}</b></div>
                  <div className="review-detail"><span>Doctor</span><b>{visit.assignedDoctor || visit.doctor || "—"}</b></div>
                  <div className="review-detail"><span>Department</span><b>{visit.department || "General OPD"}</b></div>
                  <div className="review-detail"><span>Complaint</span><b>{visit.complaint || "Not provided"}</b></div>
                  {visit.status === "CONSULTATION_COMPLETED" && (
                    <>
                      <div className="review-detail"><span>Clinical Assessment</span><b>{visit.consultation?.assessment || "Not provided"}</b></div>
                      <div className="review-detail"><span>Diagnosis / Impression</span><b>{visit.consultation?.diagnosis || "Not provided"}</b></div>
                    </>
                  )}
                  {documentNames(visit).length > 0 && (
                    <div className="review-detail"><span>Documents</span><b>{documentNames(visit).join(", ")}</b></div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section></div>
  );
}

// Assigned → In Consultation → Completed, at a glance.
function MiniPipeline({ status }) {
  const steps = ["Assigned", "In Consultation", "Completed"];
  const stageIndex = status === "CONSULTATION_COMPLETED" ? 2 : status === "IN_CONSULTATION" ? 1 : 0;
  return <div className="status-pipeline doctor-pipeline">
    {steps.map((label, i) => <div className={"pipeline-step" + (i < stageIndex ? " done" : i === stageIndex ? " current" : "")} key={label}>
      <span className="pipeline-dot">{i < stageIndex ? "✓" : i === stageIndex ? "●" : "○"}</span>
      <small>{label}</small>
    </div>)}
  </div>;
}

function ConsultationForm({ ayush, consult, setConsult, onComplete, onSaveDraft, onCancel }) {
  const update = (key) => (e) => setConsult((c) => ({ ...c, [key]: e.target.value }));

  const addMedication = () => {
    setConsult((c) => ({
      ...c,
      medications: [
        ...(Array.isArray(c.medications) ? c.medications : []),
        { name: "", dose: "", frequency: "", duration: "", instructions: "", source: "DOCTOR" },
      ],
    }));
  };

  const updateMedication = (index, key) => (e) => {
    const value = e.target.value;
    setConsult((c) => ({
      ...c,
      medications: (c.medications || []).map((med, i) => i === index ? { ...med, [key]: value, source: "DOCTOR" } : med),
    }));
  };

  const removeMedication = (index) => {
    setConsult((c) => ({
      ...c,
      medications: (c.medications || []).filter((_, i) => i !== index),
    }));
  };

  const medications = Array.isArray(consult.medications) ? consult.medications : [];

  return (
    <section className="consultation-panel doctor-consultation-form">
      <div className="consultation-form-header">
        <div>
          <span className="landing-eyebrow">CONSULTATION ENTRY</span>
          <h2 className="review-section-title">{ayush ? "Ayurvedic Consultation" : "Doctor Consultation"}</h2>
          <p className="human-loop-note">Description and medications are optional. Final clinical decisions remain with the physician / Vaidya.</p>
        </div>
        <span className="optional-badge">All fields optional</span>
      </div>

      <div className="consultation-section-heading">Clinical Description / Management Plan <span>(Optional)</span></div>
      <textarea
        className="consultation-description"
        value={consult.description || ""}
        onChange={update("description")}
        placeholder="Enter clinical description, management plan, lifestyle advice or follow-up guidance. (Optional)"
        aria-label="Clinical description or management plan"
      />

      <div className="consultation-section-heading medication-heading">
        <span>Active Formulations &amp; Medications <span>(Optional)</span></span>
        <button type="button" className="btn btn-outline btn-sm" onClick={addMedication}>＋ Add Medication</button>
      </div>

      <div className="medication-table-wrap">
        <table className="medication-table">
          <thead>
            <tr>
              <th>Medicine / Formulation</th>
              <th>Dose</th>
              <th>Frequency</th>
              <th>Duration</th>
              <th>Instructions</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {medications.length === 0 ? (
              <tr>
                <td colSpan="6" className="medication-empty">No medications added. Medication entry is optional.</td>
              </tr>
            ) : medications.map((med, index) => (
              <tr key={`med-${index}`}>
                <td><input value={med.name || ""} onChange={updateMedication(index, "name")} placeholder="Medicine / formulation (Optional)" /></td>
                <td><input value={med.dose || ""} onChange={updateMedication(index, "dose")} placeholder="Dose" /></td>
                <td><input value={med.frequency || ""} onChange={updateMedication(index, "frequency")} placeholder="Frequency" /></td>
                <td><input value={med.duration || ""} onChange={updateMedication(index, "duration")} placeholder="Duration" /></td>
                <td><input value={med.instructions || ""} onChange={updateMedication(index, "instructions")} placeholder="Instructions (Optional)" /></td>
                <td><button type="button" className="medication-remove" onClick={() => removeMedication(index)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="medication-add-row">
        <span>Use <b>＋ Add Medication</b> to add another optional prescription row.</span>
        <span className="doctor-form-note">Doctor / Vaidya verification required</span>
      </div>

      <div className="consultation-disclaimer">
        <span aria-hidden="true">ⓘ</span>
        <span>All fields in this consultation section are optional. Final prescription and clinical decisions are made by the physician / Vaidya.</span>
      </div>

      <div className="review-actions consultation-form-actions">
        <button className="btn btn-outline" onClick={onCancel}>Cancel</button>
        <button className="btn btn-outline" onClick={onSaveDraft}>Save Draft</button>
        <button className="btn btn-primary" onClick={onComplete}>✓ Save Consultation</button>
      </div>
    </section>
  );
}

function Sources({ patient, close }) {
  const docs = documentNames(patient);
  const answers = patient.intake?.answers || [];
  return <div className="overlay"><section className="modal source-modal" role="dialog" aria-modal="true">
    <button className="modal-close" onClick={close} aria-label="Close dialog">×</button>
    <h2>Clinical Data Origin &amp; Audit Trail — Case #{patient.id}</h2>
    <article className="source-card">
      <h3>Patient Responses</h3>
      {answers.length ? <ul>{answers.map((a,i)=><li key={`${a.questionId}-${i}`}><b>{a.questionId}:</b> {Array.isArray(a.value)?a.value.join(', '):String(a.value)} · <span>Source: {a.source || 'PATIENT'}</span></li>)}</ul> : <p>No normalized patient responses recorded.</p>}
    </article>
    {patient.redFlags?.length > 0 && <article className="source-card"><h3>Red Flags</h3><p>{patient.redFlags.join(', ')}</p><span className="verification-badge">Source: Safety Screening Rules</span></article>}
    {docs.length > 0 && <article className="source-card">
      <h3>Uploaded Documents</h3><p><b>Source Type:</b> Uploaded Record</p><ul>{docs.map(name=><li key={name}>📄 {name}</li>)}</ul><span className="ocr-tag">Demo OCR / Extracted Data · Requires Physician Validation</span>
    </article>}
    {patient.consultation && <article className="source-card"><h3>Doctor Consultation</h3><p><b>Description / Management Plan:</b> {patient.consultation.description || patient.consultation.plan || 'Not recorded'}</p>{Array.isArray(patient.consultation.medications) && patient.consultation.medications.length > 0 && <p><b>Medications:</b> {patient.consultation.medications.map((med) => med.name).filter(Boolean).join(', ') || 'Not recorded'}</p>}<span className="verification-badge">Source: Doctor</span></article>}
  </section></div>;
}
