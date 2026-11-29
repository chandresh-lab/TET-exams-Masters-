import { ScoreCard, SubjectCode } from '../types';

const SUBJECT_PDF_LABELS: Record<SubjectCode, string> = {
  cdp: 'Child Dev & Pedagogy',
  hindi: 'Hindi Language',
  english: 'English Language',
  maths: 'Mathematics',
  evs: 'Environmental Studies',
  science: 'Science',
  social_science: 'Social Studies',
  sanskrit: 'Sanskrit',
  gk_ca: 'GK & Current Affairs',
  reasoning: 'Reasoning Ability',
  computer_it: 'Computer & IT',
  teaching_skills: 'Teaching Skills',
};

export async function generateScoreCardPdf(scoreCard: ScoreCard): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const isQualified = scoreCard.result === 'QUALIFIED';
  const breakdown = Array.isArray(scoreCard.subjectBreakdown)
    ? scoreCard.subjectBreakdown.slice(0, 10)
    : [];
  const hasBreakdown = breakdown.length > 0;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // 1. Background Theme (#0A1628 - Dark Navy Blue)
  doc.setFillColor(10, 22, 40);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // 2. Gold Certificate Border (#FFD400)
  doc.setDrawColor(255, 212, 0);
  doc.setLineWidth(1.5);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  // Inner decorative border
  doc.setDrawColor(255, 212, 0);
  doc.setLineWidth(0.4);
  doc.rect(11, 11, pageWidth - 22, pageHeight - 22);

  // 3. Header Seal / Badge Banner
  const headerTop = hasBreakdown ? 14 : 15;
  const headerH = hasBreakdown ? 38 : 42;
  doc.setFillColor(20, 38, 66);
  doc.roundedRect(15, headerTop, pageWidth - 30, headerH, 3, 3, 'F');
  doc.setDrawColor(255, 212, 0);
  doc.setLineWidth(0.8);
  doc.roundedRect(15, headerTop, pageWidth - 30, headerH, 3, 3, 'S');

  // Main Header Text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(hasBreakdown ? 20 : 22);
  doc.setTextColor(255, 212, 0); // Gold
  doc.text('TET MASTER', pageWidth / 2, headerTop + 11, { align: 'center' });

  doc.setFontSize(hasBreakdown ? 10 : 11);
  doc.setTextColor(255, 255, 255);
  doc.text('UPTET, CTET, SUPER TET & TGT/PGT | 2013-2026', pageWidth / 2, headerTop + 19, { align: 'center' });

  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184); // Slate 400
  doc.text('OFFICIAL EXAMINATION SCORE CARD & VERIFIED CERTIFICATE', pageWidth / 2, headerTop + 26.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 212, 0);
  doc.text(`CERTIFICATE ID: ${scoreCard.certificateId}`, pageWidth / 2, headerTop + 34, { align: 'center' });

  // 4. Candidate & Exam Details Card
  let currentY = hasBreakdown ? 55 : 64;
  const profileH = hasBreakdown ? 39 : 45;
  doc.setFillColor(16, 31, 54);
  doc.roundedRect(15, currentY, pageWidth - 30, profileH, 3, 3, 'F');
  doc.setDrawColor(30, 49, 79);
  doc.setLineWidth(0.5);
  doc.roundedRect(15, currentY, pageWidth - 30, profileH, 3, 3, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 212, 0);
  doc.text('CANDIDATE & EXAMINATION PROFILE', 20, currentY + 7.5);

  doc.setDrawColor(30, 49, 79);
  doc.line(20, currentY + 10.5, pageWidth - 20, currentY + 10.5);

  const rowGap = hasBreakdown ? 6.5 : 8;
  doc.setFontSize(8.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('Candidate Name:', 20, currentY + 17);
  doc.text('Target Exam:', 20, currentY + 17 + rowGap);
  doc.text('Paper Level:', 20, currentY + 17 + rowGap * 2);
  doc.text('Test Date:', 20, currentY + 17 + rowGap * 3);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(scoreCard.candidateName || 'TET Candidate', 65, currentY + 17);
  doc.text(`${scoreCard.exam} ${scoreCard.year}`, 65, currentY + 17 + rowGap);
  doc.text(`${scoreCard.paper} (${scoreCard.subjectTitle || 'All Subjects'})`, 65, currentY + 17 + rowGap * 2);
  doc.text(new Date(scoreCard.completedAt || Date.now()).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }), 65, currentY + 17 + rowGap * 3);

  // 5. Result Status Callout (Qualified / Not Qualified)
  currentY += profileH + (hasBreakdown ? 3.5 : 7);
  const resultH = hasBreakdown ? 19 : 22;
  if (isQualified) {
    doc.setFillColor(6, 78, 59); // Emerald 900
    doc.setDrawColor(16, 185, 129); // Emerald 500
    doc.setLineWidth(1.2);
    doc.roundedRect(15, currentY, pageWidth - 30, resultH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(hasBreakdown ? 13 : 14);
    doc.setTextColor(52, 211, 153); // Emerald 400
    doc.text('RESULT: QUALIFIED / UTTEERN (PASS) [QUALIFIED]', pageWidth / 2, currentY + (hasBreakdown ? 8.5 : 10), { align: 'center' });

    doc.setFontSize(8.2);
    doc.setTextColor(209, 250, 229);
    doc.text('Congratulations! You have satisfied the statutory qualifying benchmark for Teachers Eligibility.', pageWidth / 2, currentY + (hasBreakdown ? 14.5 : 17), { align: 'center' });
  } else {
    doc.setFillColor(69, 10, 10); // Red 950
    doc.setDrawColor(239, 68, 68); // Red 500
    doc.setLineWidth(1.2);
    doc.roundedRect(15, currentY, pageWidth - 30, resultH, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(hasBreakdown ? 12.5 : 13);
    doc.setTextColor(248, 113, 113); // Red 400
    doc.text('RESULT: NOT QUALIFIED / ANUTTEERN', pageWidth / 2, currentY + (hasBreakdown ? 8.5 : 10), { align: 'center' });

    doc.setFontSize(8.2);
    doc.setTextColor(254, 202, 202);
    doc.text('Score is below the 60% qualifying threshold. Review detailed solutions and retake mock test.', pageWidth / 2, currentY + (hasBreakdown ? 14.5 : 17), { align: 'center' });
  }

  // 6. Detailed Score Breakdown Table
  currentY += resultH + (hasBreakdown ? 4 : 6);
  const metricsRowStep = hasBreakdown ? 6.0 : 8.5;
  const metricsBoxH = hasBreakdown ? 56 : 80;
  doc.setFillColor(16, 31, 54);
  doc.roundedRect(15, currentY, pageWidth - 30, metricsBoxH, 3, 3, 'F');
  doc.setDrawColor(30, 49, 79);
  doc.setLineWidth(0.5);
  doc.roundedRect(15, currentY, pageWidth - 30, metricsBoxH, 3, 3, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 212, 0);
  doc.text('OFFICIAL PERFORMANCE METRICS & MARKS BREAKDOWN', 20, currentY + 7.5);
  doc.setDrawColor(30, 49, 79);
  doc.line(20, currentY + 10.5, pageWidth - 20, currentY + 10.5);

  const metrics = [
    { label: 'Total Questions in Exam:', value: `${scoreCard.totalQuestions} Questions`, color: [255, 255, 255] },
    { label: 'Total Attempted:', value: `${scoreCard.attempted} Questions`, color: [255, 255, 255] },
    { label: 'Correct Answers (Marks Obtained):', value: `${scoreCard.correct} Marks (${scoreCard.marks}/${scoreCard.totalQuestions})`, color: [52, 211, 153] },
    { label: 'Wrong Answers:', value: `${scoreCard.wrong} Questions`, color: [248, 113, 113] },
    { label: 'Skipped / Unattempted:', value: `${scoreCard.skipped} Questions`, color: [148, 163, 184] },
    { label: 'Final Score Percentage:', value: `${scoreCard.percentage}%`, color: [255, 212, 0] },
    { label: 'Official Qualifying Standard:', value: '60% (90 Marks for General, 82 for Reserved)', color: [255, 255, 255] },
  ];

  let rowY = currentY + (hasBreakdown ? 16.5 : 19);
  metrics.forEach((row, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(20, 38, 66);
      doc.rect(18, rowY - (hasBreakdown ? 3.8 : 4.5), pageWidth - 36, hasBreakdown ? 5.6 : 8, 'F');
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(hasBreakdown ? 8 : 8.5);
    doc.setTextColor(203, 213, 225);
    doc.text(row.label, 22, rowY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(row.color[0], row.color[1], row.color[2]);
    doc.text(row.value, pageWidth - 22, rowY, { align: 'right' });

    rowY += metricsRowStep;
  });

  currentY += metricsBoxH + (hasBreakdown ? 4 : 6);

  // 6B. Subject-Wise Marks Breakdown (2-column compact grid)
  if (hasBreakdown) {
    const numRows = Math.ceil(breakdown.length / 2);
    const subjRowStep = numRows <= 3 ? 11.5 : 9.2;
    const subjBoxH = 13 + numRows * subjRowStep + 2;

    doc.setFillColor(16, 31, 54);
    doc.roundedRect(15, currentY, pageWidth - 30, subjBoxH, 3, 3, 'F');
    doc.setDrawColor(30, 49, 79);
    doc.setLineWidth(0.5);
    doc.roundedRect(15, currentY, pageWidth - 30, subjBoxH, 3, 3, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(255, 212, 0);
    doc.text('SUBJECT-WISE MARKS BREAKDOWN', 20, currentY + 7.5);
    doc.setDrawColor(30, 49, 79);
    doc.line(20, currentY + 10.5, pageWidth - 20, currentY + 10.5);

    const colWidth = (pageWidth - 46) / 2;
    breakdown.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellX = 20 + col * (colWidth + 6);
      const cellY = currentY + 15.5 + row * subjRowStep;

      const pct = item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
      const label = SUBJECT_PDF_LABELS[item.subject] || item.subject.replace(/_/g, ' ').toUpperCase();
      const color =
        pct >= 60 ? [52, 211, 153] : pct >= 40 ? [251, 191, 36] : [248, 113, 113];

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(226, 232, 240);
      doc.text(label, cellX, cellY);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(color[0], color[1], color[2]);
      doc.text(`${item.correct}/${item.total} (${pct}%)`, cellX + colWidth, cellY, { align: 'right' });

      // Mini progress track + bar
      doc.setFillColor(30, 49, 79);
      doc.rect(cellX, cellY + 1.8, colWidth, 1.8, 'F');
      doc.setFillColor(color[0], color[1], color[2]);
      doc.rect(cellX, cellY + 1.8, Math.max(0.5, (colWidth * Math.min(100, Math.max(0, pct))) / 100), 1.8, 'F');
    });

    currentY += subjBoxH + 4;
  }

  // 7. Security & Official Verification Seal Footer
  const footerH = hasBreakdown ? 25 : 30;
  doc.setFillColor(20, 38, 66);
  doc.roundedRect(15, currentY, pageWidth - 30, footerH, 3, 3, 'F');
  doc.setDrawColor(255, 212, 0);
  doc.setLineWidth(0.4);
  doc.roundedRect(15, currentY, pageWidth - 30, footerH, 3, 3, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 212, 0);
  doc.text('ELECTRONIC SYSTEM VERIFICATION & COMPLIANCE', 20, currentY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(148, 163, 184);
  doc.text('• This Score Card has been automatically evaluated and authenticated by the TET MASTER Exam Portal.', 20, currentY + 12);
  doc.text(`• Verification Key: ${scoreCard.certificateId} | Timestamp: ${scoreCard.completedAt || new Date().toISOString()}`, 20, currentY + 16.5);
  doc.text('• Support & Grievance Contact: aaravitssolutions@gmail.com | Jaunpur, Uttar Pradesh, India.', 20, currentY + 21);

  // 8. Bottom Brand Tagline
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 212, 0);
  doc.text('TET MASTER © 2017 - 2026 | Dedicated to India\'s Future Teachers & Aspirants', pageWidth / 2, pageHeight - 13, { align: 'center' });

  // Save the PDF (with Android WebView safe data URL fallback)
  const filename = `${(scoreCard.candidateName || 'Candidate').replace(/\s+/g, '_')}_${scoreCard.exam}_${scoreCard.certificateId}.pdf`;
  try {
    doc.save(filename);
  } catch {
    const dataUri = doc.output('datauristring');
    const a = document.createElement('a');
    a.href = dataUri;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
