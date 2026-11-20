import { validateDoc } from '../../../schema';
export async function POST(request) {
  try {
    const doc = validateDoc(await request.json());
    return Response.json({ doc });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 422 });
  }
}
