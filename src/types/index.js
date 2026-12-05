// Shared type definitions (plain JS typedefs via JSDoc for editor support).
// Kept lightweight so the service layer stays swap-friendly.

/**
 * @typedef {Object} Issue
 * @property {string} id              Ticket ID, e.g. LIC-1001
 * @property {string} building
 * @property {string} floor
 * @property {string} location
 * @property {string} subLocation
 * @property {string} scope
 * @property {string} rootCause
 * @property {string} description
 * @property {'Low'|'Medium'|'High'|'Critical'} priority
 * @property {boolean} essential
 * @property {string} assignedOwner
 * @property {string} concernedName
 * @property {string} concernedEmail
 * @property {string} concernedWhatsapp
 * @property {'Open'|'In Progress'|'Pending Verification'|'Verified & Closed'} status
 * @property {string} createdAt       ISO timestamp
 * @property {string|null} resolvedByOwner
 * @property {string|null} resolvedByStaff
 * @property {string|null} resolutionNotes
 * @property {string|null} resolvedAt
 */

/**
 * @typedef {Object} Settings
 * @property {string} staffPin
 * @property {boolean} privateMode   When true, public visitors see nothing
 * @property {string} orgName
 * @property {string} venueName
 * @property {{enabled: boolean, recipients: string[]}} autoEmails
 */

export const DEFAULT_AUTO_EMAIL_RECIPIENTS = [
  'r.manzur@lcsc.qa',
  'OP.helpdesk@lcsc.qa',
  'operations@circuitlosail.com',
];

export const DEFAULT_SETTINGS = {
  staffPin: '1234',
  privateMode: true,
  orgName: 'Lusail International Circuit',
  venueName: 'Lusail International Circuit',
  autoEmails: { enabled: false, recipients: [...DEFAULT_AUTO_EMAIL_RECIPIENTS] },
};
