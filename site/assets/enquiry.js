const form = document.querySelector('#enquiry-form');
const fields = document.querySelector('#enquiry-fields');
const preview = document.querySelector('#enquiry-preview');
const previewTitle = document.querySelector('#preview-title');
const previewDetails = document.querySelector('#preview-details');
const reviewNote = document.querySelector('#enquiry-review-note');
const deliveryStatus = document.querySelector('#enquiry-delivery-status');
const submitButton = form.querySelector('button[type="submit"]');

const intent = form.elements.namedItem('intent');
const machine = form.elements.namedItem('machine');
const listing = form.elements.namedItem('listing');
const machineLocation = form.elements.namedItem('machineLocation');
const destination = form.elements.namedItem('destination');
const email = form.elements.namedItem('email');
const phone = form.elements.namedItem('phone');
const machineLabel = machine.closest('label');
const listingLabel = listing.closest('label');
const listingOptional = document.querySelector('#listing-optional');
const sourceInstructions = document.querySelector('#source-instructions');
const inspectionInstructions = document.querySelector('#inspection-instructions');
const textFields = fields.querySelectorAll('input:not([type="radio"], [name="website"])');
const endpoint = '/api/enquiry';
let liveDelivery = false;
let sending = false;
let lastSubmission;

function clearPreview() {
  preview.hidden = true;
  previewDetails.replaceChildren();
}

function clearFeedback() {
  clearPreview();
  if (!sending) deliveryStatus.textContent = '';
}

function updateEnquiryMode() {
  const isInspection = intent.value === 'inspection';
  const firstField = isInspection ? listingLabel : machineLabel;
  const fieldGroup = firstField.parentElement;
  if (firstField !== fieldGroup.firstElementChild) {
    fieldGroup.prepend(firstField);
  }

  machine.required = !isInspection;
  machine.setCustomValidity('');
  listing.setCustomValidity('');
  listingOptional.hidden = isInspection;
  sourceInstructions.hidden = isInspection;
  inspectionInstructions.hidden = !isInspection;
  fieldGroup.setAttribute('aria-describedby', isInspection ? inspectionInstructions.id : sourceInstructions.id);
}

form.addEventListener('input', (event) => {
  if (event.target.name === 'intent') {
    updateEnquiryMode();
  } else {
    event.target.setCustomValidity('');
    email.setCustomValidity('');
    if (event.target === machine) listing.setCustomValidity('');
  }
  clearFeedback();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  clearFeedback();

  for (const field of textFields) {
    field.setCustomValidity(field.required && !field.value.trim() ? form.dataset.emptyMessage : '');
  }

  if (!email.value.trim() && !phone.value.trim()) {
    email.setCustomValidity(form.dataset.contactMessage);
  } else if (email.validity.typeMismatch && form.dataset.emailMessage) {
    email.setCustomValidity(form.dataset.emailMessage);
  }

  if (listing.value && (listing.validity.typeMismatch || !/^https?:\/\//i.test(listing.value))) {
    listing.setCustomValidity(form.dataset.listingMessage);
  } else if (intent.value === 'inspection' && !listing.value.trim() && !machine.value.trim()) {
    listing.setCustomValidity(form.dataset.inspectionMessage);
  }

  if (!form.reportValidity()) return;

  if (liveDelivery) {
    await sendEnquiry();
    return;
  }

  for (const field of fields.querySelectorAll('input:not([name="website"])')) {
    const isRadio = field.type === 'radio';
    if (isRadio && !field.checked) continue;
    const value = isRadio ? field.labels[0].textContent.trim() : field.value.trim();
    if (!value) continue;
    const label = isRadio
      ? field.closest('fieldset').querySelector('legend').textContent
      : field.labels[0].firstChild.textContent.trim();
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    previewDetails.append(term, description);
  }

  preview.hidden = false;
  previewTitle.focus();
});

async function sendEnquiry() {
  const details = Object.fromEntries(new FormData(form));
  const snapshot = JSON.stringify(details);
  if (lastSubmission?.snapshot === snapshot && lastSubmission.accepted) {
    deliveryStatus.textContent = form.dataset.sentMessage;
    return;
  }

  const retryId = lastSubmission?.snapshot === snapshot ? lastSubmission.requestId : null;
  sending = true;
  fields.disabled = true;
  deliveryStatus.textContent = form.dataset.sendingMessage;
  try {
    const requestId = retryId ?? crypto.randomUUID();
    lastSubmission = { snapshot, requestId, accepted: false };
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...details, requestId }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok || (await response.json()).accepted !== true) throw new Error('Delivery failed');
    lastSubmission.accepted = true;
    deliveryStatus.textContent = form.dataset.sentMessage;
  } catch {
    deliveryStatus.textContent = form.dataset.failureMessage;
  } finally {
    fields.disabled = false;
    sending = false;
  }
}

async function checkDeliveryMode() {
  try {
    const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!response.ok || (await response.json()).live !== true) return;
    liveDelivery = true;
    reviewNote.hidden = true;
    submitButton.textContent = form.dataset.submitLabel;
  } catch {
    // The static Codespaces preview can still show a local enquiry preview.
  }
}

document.querySelectorAll('[data-enquiry]').forEach((link) => {
  link.addEventListener('click', () => {
    if (intent.value !== link.dataset.enquiry) {
      intent.value = link.dataset.enquiry;
      updateEnquiryMode();
      clearFeedback();
    }
    if (link.dataset.machine && machine.value !== link.dataset.machine) {
      machine.value = link.dataset.machine;
      machine.setCustomValidity('');
      clearFeedback();
    }
  });
});

const enquiryParams = new URLSearchParams(window.location.search);
const requestedIntent = enquiryParams.get('intent');
if (requestedIntent === 'inspection' || requestedIntent === 'source') {
  intent.value = requestedIntent;
  const locationField = requestedIntent === 'inspection' ? machineLocation : destination;
  const location = enquiryParams.get(locationField.name)?.trim();
  if (location && !locationField.value) {
    locationField.value = location.slice(0, locationField.maxLength);
  }
}

updateEnquiryMode();
form.noValidate = true;
fields.disabled = false;
void checkDeliveryMode();
