import { getStarsTonRate } from "@/lib/rates";

export async function GET() {
  const rate = await getStarsTonRate();
  const pinRequired = Boolean(process.env.ADMIN_PIN?.trim());
  return Response.json({ rate, pinRequired });
}
