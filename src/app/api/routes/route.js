import dbConnect, { getDatabase } from '@/lib/mongodb';
import Route from '@/models/Route';
import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';

function addMinutesToTime(timeStr, minutesToAdd) {
  const [hours, mins] = (timeStr || '08:00').split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(mins)) return null;

  const totalMinutes = hours * 60 + mins + Number(minutesToAdd || 0);
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const m = String(wrapped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function attachArrivalTimes(routeObj) {
  const sortedStops = [...(routeObj.stops || [])].sort((a, b) => a.order - b.order);
  const stopsWithEta = sortedStops.map((stop) => ({
    ...stop,
    expectedArrival: addMinutesToTime(routeObj.departureTime, stop.minutesFromStart),
  }));

  return {
    ...routeObj,
    stops: stopsWithEta,
  };
}

// GET: Fetch all routes or search trips by ?from=...&to=...
export async function GET(request) {
  try {
    const database = await getDatabase();

    const { searchParams } = new URL(request.url);
    const from = searchParams.get('from')?.trim().toLowerCase();
    const to = searchParams.get('to')?.trim().toLowerCase();

    const routes = database.isLocal
      ? await database.collection('routes').find({}).toArray()
      : (await dbConnect(), await Route.find({}).lean());
    let results = routes.map(attachArrivalTimes);

    if (from && to) {
      results = results
        .map((route) => {
          const fromIndex = route.stops.findIndex((s) =>
            s.name.toLowerCase().includes(from)
          );
          const toIndex = route.stops.findIndex((s) =>
            s.name.toLowerCase().includes(to)
          );

          if (fromIndex === -1 || toIndex === -1 || fromIndex >= toIndex) {
            return null;
          }

          const pickupStop = route.stops[fromIndex];
          const dropoffStop = route.stops[toIndex];

          return {
            ...route,
            tripSummary: {
              from: pickupStop.name,
              to: dropoffStop.name,
              expectedPickupTime: pickupStop.expectedArrival,
              expectedDropoffTime: dropoffStop.expectedArrival,
              estimatedDurationMins: dropoffStop.minutesFromStart - pickupStop.minutesFromStart,
            },
          };
        })
        .filter(Boolean);
    }

    return NextResponse.json({ success: true, data: results }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

// POST: Create a new route
export async function POST(request) {
  try {
    const database = await getDatabase();
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A route object is required.' }, { status: 400 });
    }
    if (database.isLocal) {
      const routeName = typeof body.routeName === 'string' ? body.routeName.trim() : '';
      const busNumber = typeof body.busNumber === 'string' ? body.busNumber.trim() : '';
      const capacity = Number(body.capacity);
      const stops = body.stops === undefined ? [] : body.stops;
      if (!routeName || !busNumber || !Number.isFinite(capacity) || !Array.isArray(stops)
        || stops.some((stop) => !stop || typeof stop.name !== 'string' || !Number.isFinite(Number(stop.order)))) {
        return NextResponse.json({ success: false, error: 'Route name, bus number, capacity, and valid stops are required.' }, { status: 400 });
      }
    }
    const newRoute = database.isLocal
      ? {
        ...body,
        routeName: body.routeName.trim(),
        busNumber: body.busNumber.trim(),
        capacity: Number(body.capacity),
        status: body.status || 'Active',
        departureTime: body.departureTime || '08:00',
        stops: (body.stops || []).map((stop) => ({ ...stop, order: Number(stop.order), minutesFromStart: Number(stop.minutesFromStart || 0) })),
        id: body.id || randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      : (await dbConnect(), await Route.create(body));
    if (database.isLocal) await database.collection('routes').insertOne(newRoute);
    return NextResponse.json({ success: true, data: newRoute }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
