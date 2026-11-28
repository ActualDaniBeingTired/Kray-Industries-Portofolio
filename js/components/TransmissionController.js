export class TransmissionController {
  constructor(formId, recipientEmail, audioEngine = null) {
    this.form = document.getElementById(formId);
    this.recipient = recipientEmail;
    this.audio = audioEngine;
  }

  init() {
    if (!this.form) return;
    const nameInput = document.getElementById('txSenderName');
    const subjectSelect = document.getElementById('txSubject');
    const messageInput = document.getElementById('txMessage');
    const mailtoBtn = document.getElementById('txMailtoBtn');

    const buildPayload = () => {
      const sender = (nameInput?.value || '').trim() || 'Recruiter / Collaborator';
      const subject = subjectSelect?.value || 'Data Engineering Internship Opportunity';
      const customMsg = (messageInput?.value || '').trim() ||
        'Hello Daniel,\n\nI reviewed your Kray Enterprise portfolio and would like to connect regarding an upcoming opportunity.';
      const fullBody = `From: ${sender}\n\n${customMsg}\n\nSent via KRAY ENTERPRISE Transmission Terminal`;
      return { subject, fullBody };
    };

    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.audio) this.audio.playClick();
      const { subject, fullBody } = buildPayload();
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(this.recipient)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
      window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    });

    if (mailtoBtn) {
      mailtoBtn.addEventListener('click', () => {
        if (this.audio) this.audio.playClick();
        const { subject, fullBody } = buildPayload();
        window.location.href = `mailto:${this.recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullBody)}`;
      });
    }
  }
}
