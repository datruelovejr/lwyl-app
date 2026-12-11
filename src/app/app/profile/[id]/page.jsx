'use client';

import { use } from "react";
import { useLWYL } from "../../../contexts/LWYLContext";
import { ProfileView } from "../../../components/ProfileView";
import { LoadingMoment } from "../../../components/ui/LoadingMoment";

// Phase 1 Step 3: the Profile uses ProfileView (My Results, My Insights, Compare).
// The old Viewer stays in components/Viewer.jsx, unlinked.
// "/app/profile/me" opens the signed-in person's own profile.
export default function ProfilePage({ params }) {
  const { id } = use(params);
  const { people, photos, onUploadPhoto, isLoading, viewMode, myPersonId } = useLWYL();

  // Wait for data to load before checking if person exists
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-8">
        <div className="max-w-2xl mx-auto">
          <LoadingMoment message="Loading profile..." />
        </div>
      </div>
    );
  }

  const personId = id === "me" ? myPersonId : id;
  const person = personId ? people.find(p => p.id === personId) : null;

  if (!person) {
    return (
      <div className="text-center py-15 text-muted">
        <div className="text-sm font-semibold">
          {id === "me" ? "Your profile isn't connected to this sign-in yet." : "Person not found"}
        </div>
      </div>
    );
  }

  if (!person.disc) {
    return (
      <div className="text-center py-15 text-muted">
        <div className="text-sm font-semibold">{`${person.name} hasn't completed the assessment yet.`}</div>
      </div>
    );
  }

  // Compare lists the people on this person's team. Leaders see Compare,
  // team members don't. Today the team member preview switch stands in for
  // the Member badge, which arrives in Stage 2.
  const team = people.filter(p => p.teamId === person.teamId && p.status !== "pending");
  const isLeaderView = viewMode !== "member";

  // My Insights. Drafts show only outside the team member preview, and the
  // table rules still decide who can read them (today, the Company Owner only).
  // "How true is this?" answers come from the person themselves, on their own profile.
  const showDrafts = viewMode !== "member";
  const canRate = !!myPersonId && person.id === myPersonId;

  return (
    <div className="px-6 py-4 overflow-y-auto max-h-screen">
      <ProfileView
        person={person}
        team={team}
        isLeaderView={isLeaderView}
        showDrafts={showDrafts}
        canRate={canRate}
        photos={photos}
        onUploadPhoto={onUploadPhoto}
      />
      <div className="text-center pt-2 pb-5 text-[9px] text-muted">
        &copy; Bridging the Connection Gap &middot; Dr. Daniel Truelove Jr.
      </div>
    </div>
  );
}
