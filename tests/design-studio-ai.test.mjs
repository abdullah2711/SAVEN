// Studio AI must propose materially different operational applications from
// different requirements, identify reuse, and apply only to private drafts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateStudioProposal, applyStudioProposal} from '../docs/design/save/ui/studio.js';
import {appById, addEntity, addField} from '../docs/design/save/ui/studio-model.js';

test('materially different prompts produce different entities and workflows', () => {
  const fleet = generateStudioProposal('Build a fleet maintenance system for trucks and workshop jobs');
  const clinic = generateStudioProposal('Create a clinic appointment and patient notes application');
  const field = generateStudioProposal('Design a field service app for technician visits');
  const volunteer = generateStudioProposal('Build a volunteer shift roster with assignments');
  assert.equal(fleet.mode, 'new');
  assert.equal(clinic.mode, 'new');
  assert.equal(field.mode, 'new');
  assert.equal(volunteer.mode, 'new');
  assert.deepEqual(fleet.definition.entities.map((e) => e.name), ['Vehicle', 'Maintenance job', 'Inspection']);
  assert.deepEqual(clinic.definition.entities.map((e) => e.name), ['Patient', 'Appointment', 'Clinical note']);
  assert.deepEqual(field.definition.entities.map((e) => e.name), ['Site', 'Work order', 'Visit']);
  assert.deepEqual(volunteer.definition.entities.map((e) => e.name), ['Volunteer', 'Shift', 'Assignment']);
  assert.notDeepEqual(fleet.definition.entities.map((e) => e.fields.map((f) => f.key)), clinic.definition.entities.map((e) => e.fields.map((f) => f.key)));
  for (const proposal of [fleet, clinic, field, volunteer]) assert.equal(proposal.validation.ok, true, proposal.validation.errors.join(' '));
});

test('the AI reuses a matching application and proposes a concrete extension for a modification request', () => {
  const reuse = generateStudioProposal('We need recruitment applicant tracking');
  assert.equal(reuse.mode, 'reuse');
  assert.equal(reuse.appId, 'APP-RECRUIT');
  const extension = generateStudioProposal('Add an inspection date to recruitment');
  assert.equal(extension.mode, 'extend');
  assert.equal(extension.appId, 'APP-RECRUIT');
  assert.equal(extension.extensions[0].type, 'date');
  const app = appById('APP-RECRUIT');
  const before = app.entities[0].fields.length;
  const applied = applyStudioProposal(extension);
  assert.equal(applied.ok, true, applied.reason);
  assert.equal(app.entities[0].fields.length, before + 1);
  assert.ok(app.entities[0].fields.some((f) => f.label === 'Inspection date'));
});

test('applying a new AI definition creates a private editable draft and does not install it', () => {
  const proposal = generateStudioProposal('Build a fleet maintenance system for trucks and workshop jobs');
  const applied = applyStudioProposal(proposal);
  assert.equal(applied.ok, true, applied.reason);
  assert.equal(applied.app.status, 'draft');
  assert.equal(applied.app.visibility, 'private');
  assert.equal(applied.app.entities.length, 3);
  assert.ok(applied.app.entities.some((e) => e.name === 'Vehicle'));
});

test('the AI reviews an existing application and returns concrete validation findings', () => {
  const proposal = generateStudioProposal('Review recruitment for missing capabilities and inconsistencies');
  assert.equal(proposal.mode, 'review');
  assert.equal(proposal.appId, 'APP-RECRUIT');
  assert.ok(proposal.findings.length >= 1);
  assert.ok(proposal.findings.some((finding) => /scheduled or event-driven/i.test(finding)));
  const applied = applyStudioProposal(proposal);
  assert.equal(applied.ok, true, applied.reason);
  assert.equal(applied.reviewed, true);
});
