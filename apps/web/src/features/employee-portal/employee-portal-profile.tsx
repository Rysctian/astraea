import { HRIS_REFERENCES, type ReferenceOption } from "@starter/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarClock, Loader2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { GradientAvatar } from "@/components/ui/kpi-strip";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";

type ProfileTab = "personal" | "employment" | "education" | "statutory" | "schedule";

const PROFILE_TABS: Array<{ id: ProfileTab; label: string }> = [
  { id: "personal", label: "Personal & Contact" },
  { id: "employment", label: "Employment & Org" },
  { id: "education", label: "Education & Languages" },
  { id: "statutory", label: "Government & Account" },
  { id: "schedule", label: "Schedule & Leave" },
];

function lookupLabel(code: string | null | undefined, options: readonly ReferenceOption[]): string {
  if (!code) return "—";
  return options.find((o) => o.code === code)?.label ?? code;
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="space-y-1">
      <dt className="text-[11px] font-normal text-muted-foreground">{label}</dt>
      <dd className="text-xs font-medium text-foreground">{value?.trim() ? value : "—"}</dd>
    </div>
  );
}

export function EmployeePortalProfilePage() {
  const [activeTab, setActiveTab] = useState<ProfileTab>("personal");
  const currentYear = new Date().getFullYear();

  const authQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: api.authMe,
  });

  const user = authQuery.data?.user ?? null;
  const employeeId = user?.employeeId ?? null;

  const detailQuery = useQuery({
    queryKey: ["employees", employeeId],
    queryFn: () => api.getEmployee(employeeId ?? ""),
    enabled: Boolean(employeeId),
  });

  const schedulesQuery = useQuery({
    queryKey: ["schedules", "assignments", "portal-profile", employeeId],
    queryFn: () =>
      api.listEmployeeSchedules({ employeeId: employeeId ?? "", page: 1, pageSize: 10 }),
    enabled: Boolean(employeeId),
  });

  const creditsQuery = useQuery({
    queryKey: ["leave", "my-credits", currentYear],
    queryFn: () => api.getMyLeaveCredits(currentYear),
    enabled: Boolean(employeeId),
  });

  if (authQuery.isPending || (Boolean(employeeId) && detailQuery.isPending)) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Loading your 201 profile...</span>
      </div>
    );
  }

  if (!employeeId || !detailQuery.data) {
    return (
      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        <div className="border-b border-border/80 bg-background p-6">
          <h1 className="text-base font-medium text-foreground">My Information</h1>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Your user account ({user?.email ?? "signed in"}) is not yet linked to an Employee 201
            profile. Please contact People &amp; Culture / HR to complete your 201 onboarding.
          </p>
        </div>
      </div>
    );
  }

  const { employee, supervisor, account } = detailQuery.data;
  const fullName = [
    employee.firstName,
    employee.middleName,
    employee.lastName,
    employee.nameExtension,
  ]
    .filter(Boolean)
    .join(" ");
  const initials = `${employee.firstName[0] ?? ""}${employee.lastName[0] ?? ""}`.toUpperCase();
  const statusLabel = lookupLabel(employee.employmentStatus, HRIS_REFERENCES.employmentStatuses);

  const assignments = schedulesQuery.data?.data ?? [];
  const credits = creditsQuery.data ?? [];

  return (
    <div className="flex flex-col">
      {/* Header Banner */}
      <div className="border-b border-border/75 bg-muted/15 px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <GradientAvatar
              seed={employee.employeeId}
              initials={initials}
              size="md"
              className="h-12 w-12 text-sm"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-medium tracking-tight text-foreground">{fullName}</h1>
                <span className="rounded-md border border-border/80 bg-background px-2 py-0.5 font-mono text-xs text-foreground">
                  {employee.employeeId}
                </span>
                <Badge
                  variant={employee.employmentStatus === "ACTIVE" ? "emerald" : "amber"}
                  dotColor={
                    employee.employmentStatus === "ACTIVE" ? "bg-emerald-500" : "bg-amber-500"
                  }
                >
                  {statusLabel}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {[employee.position, employee.department, employee.office]
                  .filter(Boolean)
                  .join(" · ") || "No organizational assignment yet"}
                {supervisor
                  ? ` · Reports to ${supervisor.firstName} ${supervisor.lastName} (${supervisor.employeeId})`
                  : ""}
              </p>
            </div>
          </div>

          <span className="rounded-lg border border-border/80 bg-background px-2.5 py-1 text-[11px] text-muted-foreground">
            Read-only Employee 201 · Contact HR for updates
          </span>
        </div>

        <TabsList aria-label="My 201 sections" className="mt-5">
          {PROFILE_TABS.map((tab) => (
            <TabsTrigger
              key={tab.id}
              active={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {/* Section Content */}
      <div className="mx-auto w-full max-w-4xl px-6 py-6">
        {activeTab === "personal" ? (
          <div className="space-y-6">
            <section className="border-b border-border/80 bg-background p-5">
              <h2 className="text-xs font-medium text-foreground">Personal Details</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <InfoRow label="First Name" value={employee.firstName} />
                <InfoRow label="Middle Name" value={employee.middleName} />
                <InfoRow label="Last Name" value={employee.lastName} />
                <InfoRow label="Birth Date" value={employee.birthDate} />
                <InfoRow label="Birth Place" value={employee.birthPlace} />
                <InfoRow
                  label="Gender"
                  value={lookupLabel(employee.gender, HRIS_REFERENCES.genders)}
                />
                <InfoRow
                  label="Civil Status"
                  value={lookupLabel(employee.civilStatus, HRIS_REFERENCES.civilStatuses)}
                />
                <InfoRow label="Blood Type" value={employee.bloodType} />
                <InfoRow
                  label="Nationality / Citizenship"
                  value={employee.nationality ?? employee.citizenship}
                />
                <InfoRow label="Religion" value={employee.religion} />
                <InfoRow label="Country" value={employee.country} />
                <InfoRow label="Disability Type" value={employee.disabilityType} />
              </dl>
            </section>

            <section className=" bg-background p-5">
              <h2 className="text-xs font-medium text-foreground">
                Contact &amp; Emergency Details
              </h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <InfoRow label="Work Email" value={employee.workEmail} />
                <InfoRow label="Personal Email" value={employee.personalEmail} />
                <InfoRow label="Mobile No." value={employee.mobileNo} />
                <InfoRow label="Telephone No." value={employee.telephoneNo} />
                <InfoRow label="Current Address" value={employee.currentAddress} />
                <InfoRow label="Emergency Contact" value={employee.emergencyContactName} />
                <InfoRow
                  label="Emergency Relationship"
                  value={lookupLabel(
                    employee.emergencyContactRelationship,
                    HRIS_REFERENCES.relationships,
                  )}
                />
                <InfoRow label="Emergency Contact No." value={employee.emergencyContactNo} />
              </dl>
            </section>
          </div>
        ) : null}

        {activeTab === "employment" ? (
          <div className="space-y-6">
            <section className="border-b border-border/80 bg-background p-5">
              <h2 className="text-xs font-medium text-foreground">Organizational Assignment</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <InfoRow label="Office / Branch" value={employee.office} />
                <InfoRow label="Department" value={employee.department} />
                <InfoRow label="Division" value={employee.division} />
                <InfoRow label="Section" value={employee.section} />
                <InfoRow label="Position" value={employee.position} />
                <InfoRow
                  label="Immediate Supervisor"
                  value={
                    supervisor
                      ? `${supervisor.firstName} ${supervisor.lastName} (${supervisor.employeeId})`
                      : employee.reportsToEmployeeId
                  }
                />
              </dl>
            </section>

            <section className=" bg-background p-5">
              <h2 className="text-xs font-medium text-foreground">Employment Terms</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <InfoRow label="Employment Status" value={statusLabel} />
                <InfoRow
                  label="Employee Category"
                  value={lookupLabel(employee.employeeCategory, HRIS_REFERENCES.employeeCategories)}
                />
                <InfoRow
                  label="Appointment Type"
                  value={lookupLabel(employee.appointmentType, HRIS_REFERENCES.appointmentTypes)}
                />
                <InfoRow
                  label="Classification"
                  value={lookupLabel(
                    employee.employmentClassification,
                    HRIS_REFERENCES.employmentClassifications,
                  )}
                />
                <InfoRow
                  label="Work Arrangement"
                  value={lookupLabel(employee.workArrangement, HRIS_REFERENCES.workArrangements)}
                />
                <InfoRow label="Date Hired" value={employee.dateHired} />
                <InfoRow label="Regularization Date" value={employee.regularizationDate} />
              </dl>
            </section>
          </div>
        ) : null}

        {activeTab === "education" ? (
          <section className=" bg-background p-5">
            <h2 className="text-xs font-medium text-foreground">Education &amp; Languages</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <InfoRow
                label="Educational Attainment"
                value={lookupLabel(
                  employee.educationalAttainment,
                  HRIS_REFERENCES.educationalAttainments,
                )}
              />
              <InfoRow label="Degree / Course" value={employee.degreeCourse} />
            </dl>
            <div className="mt-4 space-y-1.5">
              <p className="text-[11px] text-muted-foreground">Spoken Languages</p>
              {employee.languages && employee.languages.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {employee.languages.map((lang) => (
                    <Badge key={lang} variant="neutral">
                      {lang}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">—</p>
              )}
            </div>
          </section>
        ) : null}

        {activeTab === "statutory" ? (
          <div className="space-y-6">
            <section className="border-b border-border/80 bg-background p-5">
              <h2 className="text-xs font-medium text-foreground">Statutory IDs</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <InfoRow label="TIN No." value={employee.tinNo} />
                <InfoRow label="SSS No." value={employee.sssNo} />
                <InfoRow label="PhilHealth No." value={employee.philhealthNo} />
                <InfoRow label="Pag-IBIG / HDMF No." value={employee.pagibigNo} />
              </dl>
            </section>

            <section className=" bg-muted/20 p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-xs font-medium text-foreground">Portal Login Account</h2>
              </div>
              {account ? (
                <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                  <InfoRow label="Display Name" value={account.name} />
                  <InfoRow label="Login Email" value={account.email} />
                  <InfoRow
                    label="Linked Employee ID"
                    value={account.employeeId ?? employee.employeeId}
                  />
                </dl>
              ) : (
                <p className="mt-3 text-xs text-muted-foreground">No linked account information.</p>
              )}
            </section>
          </div>
        ) : null}

        {activeTab === "schedule" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <section className="border-b border-border/80 bg-background p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Assigned Work Schedules</span>
                </div>
                <Link
                  to="/portal/attendance"
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Open DTR →
                </Link>
              </div>
              {schedulesQuery.isPending ? (
                <p className="mt-3 text-xs text-muted-foreground">Loading schedules...</p>
              ) : assignments.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">No work schedule assigned yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {assignments.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border/75 bg-muted/20 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{item.scheduleName}</p>
                        <p className="tabular-nums text-[11px] text-muted-foreground">
                          {item.effectiveFrom} → {item.effectiveTo ?? "Ongoing"} (
                          {item.scheduleTimezone})
                        </p>
                      </div>
                      {item.isCurrent ? (
                        <Badge variant="emerald" dotColor="bg-emerald-500">
                          Current
                        </Badge>
                      ) : item.isFuture ? (
                        <Badge variant="blue">Upcoming</Badge>
                      ) : (
                        <Badge variant="neutral">History</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="border-b border-border/80 bg-background p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Leave Credits ({currentYear})</span>
                </div>
                <Link
                  to="/portal/applications/leave"
                  className="text-[11px] font-medium text-muted-foreground hover:text-foreground"
                >
                  Apply Leave →
                </Link>
              </div>
              {creditsQuery.isPending ? (
                <p className="mt-3 text-xs text-muted-foreground">Loading balances...</p>
              ) : credits.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  No annual leave credits allocated for {currentYear}.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-border/65">
                  {credits.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {c.leaveTypeCode} — {c.leaveTypeName}
                        </p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          Allocated {c.allocatedCredits} · Used {c.usedCredits} · Pending{" "}
                          {c.pendingCredits}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                        {c.availableCredits.toFixed(2)} d
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
