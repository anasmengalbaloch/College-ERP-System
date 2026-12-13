import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MOCK_INSTITUTIONS } from "@/features/institutions/mock-data";
import {
  computePlatformStats,
  createInstitutionRecord,
  filterInstitutions,
  transitionInstitutionStatus,
  updateInstitutionPolicy,
} from "@/features/institutions/service";
import {
  createInstitutionSchema,
  updateInstitutionSettingsSchema,
} from "@/features/institutions/schemas";

describe("Phase 1 — Institutions Domain & Validation", () => {
  it("computes platform KPI statistics accurately from institutions list", () => {
    const stats = computePlatformStats(MOCK_INSTITUTIONS);
    assert.equal(stats.totalColleges, 5);
    assert.equal(stats.activeColleges, 3);
    assert.equal(stats.pendingColleges, 1);
    assert.equal(stats.suspendedOrInactiveColleges, 1);
    assert.equal(stats.totalStudents, 1840 + 1325 + 610 + 2190 + 410);
    assert.equal(stats.totalFaculty, 74 + 52 + 28 + 88 + 19);
  });

  it("filters institutions by search query, status, and degree program", () => {
    const byCity = filterInstitutions(MOCK_INSTITUTIONS, { search: "Quetta" });
    assert.equal(byCity.length, 1);
    assert.equal(byCity[0]?.code, "QGC-QTA");

    const pendingOnly = filterInstitutions(MOCK_INSTITUTIONS, { status: "pending" });
    assert.equal(pendingOnly.length, 1);
    assert.equal(pendingOnly[0]?.code, "KSC-KHI");

    const msPrograms = filterInstitutions(MOCK_INSTITUTIONS, { program: "MS" });
    assert.equal(msPrograms.length, 1);
    assert.equal(msPrograms[0]?.code, "NPG-ISB");

    const intermediatePrograms = filterInstitutions(MOCK_INSTITUTIONS, {
      program: "INTERMEDIATE",
    });
    assert.equal(intermediatePrograms.length, 1);
    assert.equal(intermediatePrograms[0]?.code, "QGC-QTA");
  });

  it("validates and registers a new college while preventing duplicate codes", () => {
    const parsed = createInstitutionSchema.safeParse({
      name: "Bolan Science & Degree College",
      code: "bsdc-qta",
      city: "Quetta",
      province: "Balochistan",
      affiliation: "University of Balochistan",
      establishedYear: 2020,
      principalName: "Prof. Abdul Karim",
      contactEmail: "admin@bsdc.edu.pk",
      contactPhone: "+92 81 1234567",
      subscriptionTier: "standard",
      supportedPrograms: ["BS", "ADP", "INTERMEDIATE"],
      initialStatus: "pending",
      challanPrefix: "bsdc",
    });

    assert.equal(parsed.success, true);
    if (!parsed.success) return;

    const created = createInstitutionRecord(parsed.data, MOCK_INSTITUTIONS);
    assert.equal(created.code, "BSDC-QTA");
    assert.equal(created.challanPrefix, "BSDC");
    assert.equal(created.gradingPolicy.requiresInstitutionalConfirmation, true);

    assert.throws(
      () => createInstitutionRecord(parsed.data, [created]),
      /already registered/i,
    );
  });

  it("transitions college status and updates configurable policy settings", () => {
    const target = MOCK_INSTITUTIONS[2]; // pending college
    const activated = transitionInstitutionStatus(target, "active");
    assert.equal(activated.status, "active");

    const settingsParsed = updateInstitutionSettingsSchema.safeParse({
      principalName: "Dr. Farhan Ahmed",
      contactEmail: "principal@ksc.edu.pk",
      contactPhone: "+92 21 9998887",
      activeSession: "Spring 2027",
      challanPrefix: "ksc",
      scaleName: "UoK 4.00 Semester Scale",
      passingPercentage: 50,
      minAttendancePercentage: 80,
      includeTransferCreditsInCgpa: true,
    });

    assert.equal(settingsParsed.success, true);
    if (!settingsParsed.success) return;

    const updated = updateInstitutionPolicy(activated, settingsParsed.data);
    assert.equal(updated.challanPrefix, "KSC");
    assert.equal(updated.gradingPolicy.minAttendancePercentage, 80);
    assert.equal(updated.gradingPolicy.includeTransferCreditsInCgpa, true);
  });
});
