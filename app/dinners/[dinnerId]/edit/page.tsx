import { redirect } from "next/navigation";
import EditDinner from "@/components/dinner/EditDinner";
import { loadEditDinner } from "@/lib/dinner-page";
import { loadOneOff } from "@/lib/one-off-dinner";

export const metadata = { title: "Edit this dinner | dinnerclub" };

export default async function EditOneOffDinnerPage(props: { params: Promise<{ dinnerId: string }> }) {
  const { dinnerId } = await props.params;
  const path = `/dinners/${dinnerId}`;
  const { admin, dinner, user, isHost, people, city } = await loadOneOff(dinnerId, `${path}/edit`);
  if (!isHost || dinner.status === "cancelled" || dinner.status === "completed") redirect(path);

  const [{ data: rsvps }, { data: place }] = await Promise.all([
    admin.from("rsvps").select("user_id").eq("dinner_id", dinnerId),
    admin.from("restaurant_cache").select("place_id, name, address, types").eq("place_id", dinner.winning_restaurant_place_id ?? "").maybeSingle(),
  ]);

  return (
    <EditDinner
      {...await loadEditDinner(dinner, { userId: user.id, people, rsvps: rsvps ?? [], place })}
      path={path}
      isHost
      canCancel={dinner.created_by === user.id}
      moves={{ night: true, place: true }}
      ideas={[]}
      city={city}
      cohosts={null}
    />
  );
}
