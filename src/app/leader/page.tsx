import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBackdrop } from "@/components/brand/brand-backdrop";
import { BrandAvatar } from "@/components/brand/brand-image";
import { LeaderHelpSignals } from "@/components/help-signal/leader-help-signals";
import { LeaderSteps } from "@/components/leader/leader-steps";
import { HELP_SIGNAL_TEXTS } from "@/content/help-signal";
import { RECOMMENDATION_CATEGORIES } from "@/content/instruments/recommendation-categories";
import {
  LEADER_RECOMMENDATIONS_TEXTS,
  OPEN_PROFILES_TEXTS,
  ROLE_MAP_TEXTS,
  TEAM_PROFILE_TEXTS,
  TEAM_ROLES_QUESTIONNAIRE_TEXTS,
} from "@/content/instruments/texts";
import { LEADER_TEXTS } from "@/content/leader";
import { COLOR_LABELS, DIRECTION_LABELS } from "@/content/result";
import type { LeaderHelpSignalView } from "@/core/help-signal/types";
import type { TeamProfileView, TeamRoleMapView } from "@/core/instruments/leader-view";
import type { SharedMemberProfileView } from "@/core/instruments/shared-member-view";
import { selectRecommendationCategories } from "@/core/instruments/recommendations";
import type { TrafficColor } from "@/core/scoring/types";
import { aliasAvatar } from "@/core/team/alias-icons";
import { getActorContext } from "@/server/auth/actor";
import { getCurrentUser } from "@/server/auth/current-user";
import { getLeaderHelpSignals } from "@/server/help-signal/service";
import {
  getLeaderRoleMap,
  getLeaderSharedProfiles,
  getLeaderTeamProfile,
  getLeaderTeamRoles,
} from "@/server/instruments/service";
import { getLeaderDashboard } from "@/server/leader/service";

export const metadata: Metadata = {
  title: "Кабинет руководителя",
};

const colorCardStyles: Record<TrafficColor, string> = {
  GREEN: "border-status-green/30 bg-status-green/10",
  YELLOW: "border-status-yellow/30 bg-status-yellow/10",
  RED: "border-status-red/30 bg-status-red/10",
};

const colorBadgeStyles: Record<TrafficColor, string> = {
  GREEN: "bg-status-green/15 text-status-green",
  YELLOW: "bg-status-yellow/15 text-status-yellow",
  RED: "bg-status-red/15 text-status-red",
};

const colorMarks: Record<TrafficColor, string> = {
  GREEN: "✓",
  YELLOW: "–",
  RED: "!",
};

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Moscow",
});

function ColorBadge({ color }: { color: TrafficColor }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-medium ${colorBadgeStyles[color]}`}
    >
      <span aria-hidden="true">{colorMarks[color]}</span>
      {COLOR_LABELS[color]}
    </span>
  );
}

function RoleMapSection({ view }: { view: TeamRoleMapView | null }) {
  return (
    <section
      aria-labelledby="team-roles"
      className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
    >
      <h2 id="team-roles" className="text-xl">
        {ROLE_MAP_TEXTS.title}
      </h2>
      <p className="text-sm text-brand-indigo/70">{ROLE_MAP_TEXTS.hint}</p>

      {view?.status === "OK" ? (
        <>
          <ul className="flex flex-col gap-2">
            {view.profiles.map((profile) => (
              <li
                key={profile.aliasLabel}
                className="flex items-center justify-between gap-3 rounded-md border border-brand-indigo/10 px-4 py-3"
              >
                <span className="flex items-center gap-2 text-base font-medium">
                  <BrandAvatar
                    kind={aliasAvatar(profile.aliasLabel).kind}
                    name={aliasAvatar(profile.aliasLabel).name}
                    alt={profile.aliasLabel}
                    size={44}
                  />
                  <span>{profile.aliasLabel}</span>
                </span>
                <span className="text-sm text-brand-indigo/70">
                  {profile.topAxisLabel} · {profile.topNormalized}%
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2">
            <h3 className="text-base">{ROLE_MAP_TEXTS.distributionTitle}</h3>
            <ul className="flex flex-col gap-1">
              {view.distribution.map((item) => (
                <li
                  key={item.axis}
                  className="flex items-center justify-between text-sm text-brand-indigo/80"
                >
                  <span>{item.label}</span>
                  <span>{item.count}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-sm text-brand-indigo/60">
            {ROLE_MAP_TEXTS.sharedCountLabel}: {view.sharedCount}
          </p>
        </>
      ) : (
        <p className="text-base text-brand-indigo/70">
          {view?.status === "INSUFFICIENT_DATA"
            ? `${ROLE_MAP_TEXTS.insufficient.replace("{required}", String(view.required))} ${ROLE_MAP_TEXTS.sharedCountLabel}: ${view.sharedCount}`
            : ROLE_MAP_TEXTS.unavailable}
        </p>
      )}

      <Link href="/tests" className="text-base underline">
        {ROLE_MAP_TEXTS.testsCta}
      </Link>
    </section>
  );
}

function TeamProfileSection({ view }: { view: TeamProfileView | null }) {
  return (
    <section
      aria-labelledby="team-profile"
      className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
    >
      <h2 id="team-profile" className="text-xl">
        {TEAM_PROFILE_TEXTS.title}
      </h2>
      <p className="text-sm text-brand-indigo/70">{TEAM_PROFILE_TEXTS.hint}</p>

      {view?.status === "OK" ? (
        <>
          <ul className="flex flex-col gap-3">
            {view.axes.map((axis) => (
              <li key={axis.axis} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-base font-medium text-brand-indigo">{axis.label}</span>
                  <span className="text-sm text-brand-indigo/60">{axis.mean}%</span>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-brand-indigo/10"
                  role="img"
                  aria-label={`${axis.label}: ${axis.mean}%`}
                >
                  <div
                    className="h-full rounded-full bg-brand-blue"
                    style={{ width: `${axis.mean}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>

          {view.strongest && view.weakest ? (
            <p className="text-sm text-brand-indigo/70">
              {TEAM_PROFILE_TEXTS.strongestLabel}: {view.strongest.label} ·{" "}
              {TEAM_PROFILE_TEXTS.weakestLabel}: {view.weakest.label}
            </p>
          ) : null}

          <p className="text-sm text-brand-indigo/60">
            {TEAM_PROFILE_TEXTS.sharedCountLabel}: {view.sharedCount}
          </p>
        </>
      ) : (
        <p className="text-base text-brand-indigo/70">
          {view?.status === "INSUFFICIENT_DATA"
            ? TEAM_PROFILE_TEXTS.insufficient.replace("{required}", String(view.required))
            : TEAM_PROFILE_TEXTS.unavailable}
        </p>
      )}
    </section>
  );
}

function TeamRolesSection({ view }: { view: TeamRoleMapView | null }) {
  return (
    <section
      aria-labelledby="team-roles-questionnaire"
      className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
    >
      <h2 id="team-roles-questionnaire" className="text-xl">
        {TEAM_ROLES_QUESTIONNAIRE_TEXTS.title}
      </h2>
      <p className="text-sm text-brand-indigo/70">{TEAM_ROLES_QUESTIONNAIRE_TEXTS.hint}</p>

      {view?.status === "OK" ? (
        <>
          <ul className="flex flex-col gap-2">
            {view.profiles.map((profile) => (
              <li
                key={profile.aliasLabel}
                className="flex items-center justify-between gap-3 rounded-md border border-brand-indigo/10 px-4 py-3"
              >
                <span className="flex items-center gap-2 text-base font-medium">
                  <BrandAvatar
                    kind={aliasAvatar(profile.aliasLabel).kind}
                    name={aliasAvatar(profile.aliasLabel).name}
                    alt={profile.aliasLabel}
                    size={44}
                  />
                  <span>{profile.aliasLabel}</span>
                </span>
                <span className="text-sm text-brand-indigo/70">
                  {profile.topAxisLabel} · {profile.topNormalized}%
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2">
            <h3 className="text-base">{TEAM_ROLES_QUESTIONNAIRE_TEXTS.distributionTitle}</h3>
            <ul className="flex flex-col gap-1">
              {view.distribution.map((item) => (
                <li
                  key={item.axis}
                  className="flex items-center justify-between text-sm text-brand-indigo/80"
                >
                  <span>{item.label}</span>
                  <span>{item.count}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-sm text-brand-indigo/60">
            {TEAM_ROLES_QUESTIONNAIRE_TEXTS.sharedCountLabel}: {view.sharedCount}
          </p>
        </>
      ) : (
        <p className="text-base text-brand-indigo/70">
          {view?.status === "INSUFFICIENT_DATA"
            ? TEAM_ROLES_QUESTIONNAIRE_TEXTS.insufficient.replace(
                "{required}",
                String(view.required),
              )
            : TEAM_ROLES_QUESTIONNAIRE_TEXTS.unavailable}
        </p>
      )}
    </section>
  );
}

function OpenProfilesSection({ profiles }: { profiles: SharedMemberProfileView[] }) {
  return (
    <section
      aria-labelledby="open-profiles"
      className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
    >
      <h2 id="open-profiles" className="text-xl">
        {OPEN_PROFILES_TEXTS.title}
      </h2>
      <p className="text-sm text-brand-indigo/70">{OPEN_PROFILES_TEXTS.hint}</p>

      {profiles.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {profiles.map((profile) => (
            <li
              key={profile.aliasLabel}
              className="flex flex-col gap-3 rounded-md border border-brand-indigo/10 px-4 py-3"
            >
              <span className="flex items-center gap-2 text-base font-medium">
                <BrandAvatar
                  kind={aliasAvatar(profile.aliasLabel).kind}
                  name={aliasAvatar(profile.aliasLabel).name}
                  alt={profile.aliasLabel}
                  size={44}
                />
                <span>{profile.aliasLabel}</span>
              </span>

              {profile.instruments.map((instrument) => (
                <div key={instrument.key} className="flex flex-col gap-2">
                  <h3 className="text-base">{instrument.title}</h3>
                  <ul className="flex flex-col gap-2">
                    {instrument.axes.map((axis) => (
                      <li key={`${instrument.key}-${axis.axis}`} className="flex flex-col gap-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-sm font-medium text-brand-indigo">
                            {axis.label}
                          </span>
                          <span className="text-sm text-brand-indigo/60">
                            {OPEN_PROFILES_TEXTS.scoreLabel} {axis.normalized}%
                            {axis.band ? ` · ${axis.band}` : ""}
                          </span>
                        </div>
                        <div
                          className="h-2 w-full overflow-hidden rounded-full bg-brand-indigo/10"
                          role="img"
                          aria-label={`${axis.label}: ${axis.normalized}%`}
                        >
                          <div
                            className="h-full rounded-full bg-brand-blue"
                            style={{ width: `${axis.normalized}%` }}
                          />
                        </div>
                        {axis.bandText ? (
                          <p className="text-sm text-brand-indigo/80">{axis.bandText}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-brand-indigo/70">{OPEN_PROFILES_TEXTS.empty}</p>
      )}
    </section>
  );
}

function RecommendationsSection() {
  const categories = selectRecommendationCategories(RECOMMENDATION_CATEGORIES, "LEADER");

  return (
    <section aria-labelledby="leader-recommendations" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-brand-indigo/60">{LEADER_RECOMMENDATIONS_TEXTS.eyebrow}</p>
        <h2 id="leader-recommendations" className="text-2xl">
          {LEADER_RECOMMENDATIONS_TEXTS.title}
        </h2>
        <p className="text-sm text-brand-indigo/70">{LEADER_RECOMMENDATIONS_TEXTS.intro}</p>
      </header>

      {categories.map((category) => (
        <article
          key={category.key}
          className="flex flex-col gap-2 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
        >
          <h3 className="text-lg">{category.title}</h3>
          <p className="text-sm text-brand-indigo/70">{category.intro}</p>
          <ul className="flex flex-col gap-3">
            {category.practices.map((practice) => (
              <li
                key={practice.key}
                className="flex flex-col gap-1 rounded-md border border-brand-indigo/10 px-4 py-3"
              >
                <span className="text-base font-medium text-brand-indigo">{practice.title}</span>
                <span className="text-base text-brand-indigo/80">{practice.summary}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}

function HelpSignalsSection({ signals }: { signals: LeaderHelpSignalView[] }) {
  return (
    <section aria-labelledby="help-signals" className="flex flex-col gap-3">
      <h2 id="help-signals" className="text-2xl">
        {HELP_SIGNAL_TEXTS.leader.title}
      </h2>
      <p className="text-sm text-brand-indigo/70">{HELP_SIGNAL_TEXTS.leader.hint}</p>
      {signals.length > 0 ? (
        <LeaderHelpSignals signals={signals} />
      ) : (
        <p className="text-base text-brand-indigo/70">{HELP_SIGNAL_TEXTS.leader.empty}</p>
      )}
    </section>
  );
}

/**
 * Секции методик (карта ролей, профиль команды, командные роли, открытые
 * профили) не зависят от цикла опроса: сотрудник может пройти тест и открыть
 * профиль даже без активного опроса. Поэтому блок рендерится и в кабинете с
 * циклом, и в ветке «нет активного цикла».
 */
function InstrumentSections({
  roleMap,
  teamProfile,
  teamRoles,
  openProfiles,
}: {
  roleMap: TeamRoleMapView | null;
  teamProfile: TeamProfileView | null;
  teamRoles: TeamRoleMapView | null;
  openProfiles: SharedMemberProfileView[];
}) {
  return (
    <>
      <RoleMapSection view={roleMap} />

      <TeamProfileSection view={teamProfile} />

      <TeamRolesSection view={teamRoles} />

      <OpenProfilesSection profiles={openProfiles} />
    </>
  );
}

export default async function LeaderPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=%2Fleader");
  }

  const actor = await getActorContext(user.id);

  if (!actor || actor.role !== "LEADER") {
    redirect("/profile");
  }

  const [
    dashboard,
    signals,
    roleMapResult,
    teamProfileResult,
    teamRolesResult,
    openProfilesResult,
  ] = await Promise.all([
    getLeaderDashboard(user.id),
    getLeaderHelpSignals(user.id),
    getLeaderRoleMap(user.id),
    getLeaderTeamProfile(user.id),
    getLeaderTeamRoles(user.id),
    getLeaderSharedProfiles(user.id),
  ]);

  const roleMap = roleMapResult.ok ? roleMapResult.data : null;
  const teamProfile = teamProfileResult.ok ? teamProfileResult.data : null;
  const teamRoles = teamRolesResult.ok ? teamRolesResult.data : null;
  const openProfiles = openProfilesResult.ok ? openProfilesResult.data : [];

  if (!dashboard) {
    return (
      <main className="relative mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
        <BrandBackdrop
          idPrefix="leader-backdrop-empty"
          className="-inset-x-4 -top-8 h-72"
          showMotifs={false}
        />

        <header className="relative flex flex-col gap-2">
          <p className="text-sm text-brand-indigo/60">{LEADER_TEXTS.eyebrow}</p>
          <h1 className="text-4xl">{LEADER_TEXTS.title}</h1>
        </header>

        <section className="rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]">
          <h2 className="text-xl">{LEADER_TEXTS.emptyCycleTitle}</h2>
          <p className="mt-2 text-base text-brand-indigo/80">{LEADER_TEXTS.emptyCycleBody}</p>
          <Link
            href="/team"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md bg-brand-indigo px-5 py-3 text-base font-medium text-brand-surface"
          >
            {LEADER_TEXTS.teamCta}
          </Link>
        </section>

        <HelpSignalsSection signals={signals} />

        <InstrumentSections
          roleMap={roleMap}
          teamProfile={teamProfile}
          teamRoles={teamRoles}
          openProfiles={openProfiles}
        />
      </main>
    );
  }

  const { traffic, leaderRating, ownState } = dashboard;

  return (
    <main className="relative mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-14">
      <BrandBackdrop
        idPrefix="leader-backdrop"
        className="-inset-x-4 -top-8 h-72"
        showMotifs={false}
      />

      <header className="relative flex flex-col gap-2">
        <p className="text-sm text-brand-indigo/60">{LEADER_TEXTS.eyebrow}</p>
        <h1 className="text-4xl">{LEADER_TEXTS.title}</h1>
        <p className="text-sm text-brand-indigo/70">{LEADER_TEXTS.subtitle}</p>
        <p className="text-sm text-brand-indigo/60">
          {LEADER_TEXTS.cycleWindowPrefix}{" "}
          {dateTimeFormatter.format(dashboard.windowEndsAt)} (МСК) ·{" "}
          {LEADER_TEXTS.cycleStatusLabels[dashboard.cycleStatus]}
        </p>
      </header>

      <HelpSignalsSection signals={signals} />

      <InstrumentSections
        roleMap={roleMap}
        teamProfile={teamProfile}
        teamRoles={teamRoles}
        openProfiles={openProfiles}
      />

      <section
        aria-labelledby="team-traffic"
        className="animate-rise flex flex-col gap-4 rounded-2xl bg-brand-surface p-5 shadow-[var(--shadow-card)]"
      >
        <h2 id="team-traffic" className="text-xl">
          {LEADER_TEXTS.trafficTitle}
        </h2>

        {traffic.status === "OK" ? (
          <>
            <div
              className={`rounded-lg border p-5 ${colorCardStyles[traffic.teamColor]}`}
            >
              <h3 className="flex items-center gap-2 text-lg">
                <span aria-hidden="true" className="text-2xl">
                  {colorMarks[traffic.teamColor]}
                </span>
                {COLOR_LABELS[traffic.teamColor]}
              </h3>
              <p className="mt-2 text-sm text-brand-indigo/80">
                {LEADER_TEXTS.weakestTitle}: {DIRECTION_LABELS[traffic.weakestDirection]}
              </p>
              <p className="mt-1 text-sm text-brand-indigo/70">
                {LEADER_TEXTS.respondentsLabel}: {traffic.respondents}
              </p>
            </div>

            <p className="text-sm text-brand-indigo/70">{LEADER_TEXTS.trafficDisclaimer}</p>

            <div className="flex flex-col gap-3">
              <h3 className="text-base">{LEADER_TEXTS.membersTitle}</h3>
              <ul className="flex flex-col gap-2">
                {traffic.members.map((member) => (
                  <li
                    key={member.aliasLabel}
                    className="flex items-center justify-between gap-3 rounded-md border border-brand-indigo/10 px-4 py-3"
                  >
                    <span className="text-base font-medium">
                      {member.emoji ? `${member.emoji} ` : ""}
                      {member.aliasLabel}
                    </span>
                    {member.color ? (
                      <ColorBadge color={member.color} />
                    ) : (
                      <span className="text-sm text-brand-indigo/60">—</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-brand-indigo/60">{LEADER_TEXTS.membersHint}</p>
            </div>
          </>
        ) : (
          <div className="rounded-md border border-brand-indigo/10 px-4 py-3">
            <p className="text-base font-medium">{LEADER_TEXTS.insufficientTitle}</p>
            <p className="mt-1 text-sm text-brand-indigo/70">
              {LEADER_TEXTS.insufficientBody}
            </p>
            <p className="mt-2 text-sm text-brand-indigo/70">
              {LEADER_TEXTS.respondentsLabel}: {traffic.respondents}
            </p>
          </div>
        )}
      </section>

      <section
        aria-labelledby="leader-rating"
        className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
      >
        <h2 id="leader-rating" className="text-xl">
          {LEADER_TEXTS.leaderRatingTitle}
        </h2>

        {leaderRating.status === "OK" ? (
          <p className="text-base text-brand-indigo/80">
            {LEADER_TEXTS.leaderRatingPrefix}: {leaderRating.avgScore.toFixed(2)} из 5 ·{" "}
            {LEADER_TEXTS.respondentsLabel}: {leaderRating.answersCount}
          </p>
        ) : (
          <p className="text-base text-brand-indigo/70">{LEADER_TEXTS.leaderRatingEmpty}</p>
        )}

        <p className="text-sm text-brand-indigo/60">{LEADER_TEXTS.leaderRatingHint}</p>
      </section>

      <section aria-labelledby="leader-steps" className="flex flex-col gap-3">
        <h2 id="leader-steps" className="text-2xl">
          {LEADER_TEXTS.stepsTitle}
        </h2>
        <p className="text-sm text-brand-indigo/70">{LEADER_TEXTS.stepsHint}</p>

        {dashboard.steps.length > 0 ? (
          <LeaderSteps steps={dashboard.steps} />
        ) : (
          <p className="text-base text-brand-indigo/70">{LEADER_TEXTS.stepsEmpty}</p>
        )}
      </section>

      <section
        aria-labelledby="own-state"
        className="flex flex-col gap-3 rounded-lg bg-brand-surface p-5 shadow-[var(--shadow-card)]"
      >
        <h2 id="own-state" className="text-xl">
          {LEADER_TEXTS.ownTitle}
        </h2>

        {ownState ? (
          <div className="flex flex-col gap-2">
            {ownState.color ? <ColorBadge color={ownState.color} /> : null}
            {ownState.weakestDirection ? (
              <p className="text-sm text-brand-indigo/80">
                {LEADER_TEXTS.weakestTitle}: {DIRECTION_LABELS[ownState.weakestDirection]}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="text-base text-brand-indigo/70">{LEADER_TEXTS.ownEmpty}</p>
        )}

        <p className="text-sm text-brand-indigo/60">{LEADER_TEXTS.ownHint}</p>

        <Link href="/result" className="text-base underline">
          {LEADER_TEXTS.ownCta}
        </Link>
      </section>

      <RecommendationsSection />

      <Link href="/team" className="text-base underline">
        {LEADER_TEXTS.teamCta}
      </Link>
    </main>
  );
}
