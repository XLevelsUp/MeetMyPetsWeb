import { listNoVaccinationPets } from "@/lib/no-vaccination";
import { teamResponse, teamSession } from "@/lib/team-messages-http";

export const dynamic = "force-dynamic";

// Active pets with no vaccination certificate uploaded, for the composer's "No vaccination certificate" audience.
export async function GET() {
  const session = await teamSession();
  if (!session.ok) return session.response;
  return teamResponse(await listNoVaccinationPets());
}
