// Deterministic safety screening; no diagnosis or prescribing.
export function evaluateRedFlags(input = {}) {
  const complaint = String(input.chiefComplaint || input.complaint || "").toLowerCase();
  const answers = Array.isArray(input.answers) ? input.answers : [];
  const vals = [
    ...(input.symptoms || []),
    ...answers.flatMap((a) => {
      if (!a) return [];
      const v = a.value;
      if (v === true) return [a.questionId, a.displayValue || ""];
      if (Array.isArray(v)) return v.concat(a.displayValue || "");
      return [];
    }),
  ].map(String).map((v) => v.toLowerCase());
  const severity = String(input.severity || "").toLowerCase();
  const severe = Number(input.painSeverity) >= 7 || /7\s*[-–]?\s*10|severe/.test(severity);
  const breathlessness = Boolean(input.breathlessness) || vals.some(v => /breathlessness|shortness|difficulty.?breathing|dyspnea/.test(v));
  const sweating = Boolean(input.sweating) || vals.some(v => /sweating|diaphoresis/.test(v));
  const confusion = Boolean(input.confusion) || vals.some(v => /confusion|drowsy|difficulty.?speaking|weakness.?one.?side/.test(v));
  const bleeding = vals.some(v => /active.?bleeding|blood.?in.?vomit|blood.?in.?urine|blood.?or.?mucus|significant.?amount/.test(v));
  const facialSwelling = vals.some(v => /facial.?throat.?swelling|swelling.*face|swelling.*lip|throat.*swelling/.test(v));
  const suddenSevereHeadache = vals.some(v => /hd_worst_ever|sudden.?severe.?headache|worst.?headache/.test(v));
  const reasons = [];
  if (complaint.includes("chest") && (breathlessness || sweating || severe)) reasons.push("Chest pain with breathlessness, sweating, or high severity");
  if ((complaint.includes("shortness") || complaint.includes("breath")) && severe) reasons.push("Severe breathlessness reported");
  if (complaint.includes("fever") && (confusion || severe)) reasons.push(confusion ? "Fever with confusion or unusual drowsiness" : "Fever with severe symptoms");
  if (complaint.includes("headache") && (suddenSevereHeadache || confusion)) reasons.push("Headache with a neurological warning sign");
  if (bleeding) reasons.push("Potential significant bleeding reported");
  if (facialSwelling) reasons.push("Potential facial or throat swelling reported");
  const isRedFlag = reasons.length > 0;
  return { priority: isRedFlag ? "HIGH" : "NORMAL", isRedFlag, reasons, recommendedDepartment: isRedFlag && complaint.includes("chest") ? "Cardiology" : "General Medicine", message: isRedFlag ? "Potential warning signs detected — clinical review recommended." : "No safety warning signs detected by the screening rules." };
}
