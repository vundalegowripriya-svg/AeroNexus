import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateAviationWeatherNote,
  extractAirlineMention,
  extractAirportMentions,
  extractFlightNumber,
  parsePilotQuery,
  pickPilotExpression,
} from './pilotQueryParser';

test('extracts route airports in natural order and reversed from/to order', () => {
  assert.deepEqual(extractAirportMentions('What flights are available from Tirupati to Hyderabad?'), ['TIR', 'HYD']);
  const reversed = parsePilotQuery('Show flights to Delhi from Mumbai tomorrow');
  assert.equal(reversed.origin, 'BOM');
  assert.equal(reversed.destination, 'DEL');
  assert.equal(reversed.filterHints.tomorrow, true);
  assert.equal(reversed.isFlightSearch, true);
  assert.deepEqual(reversed.weatherAirportCodes, ['BOM', 'DEL']);
  assert.equal(reversed.mapAction?.type, 'show_route');
  assert.equal(reversed.mapAction?.mapMode, 'india');
});

test('supports Bengaluru/Bangalore alias and direct/earliest/duration hints', () => {
  const parsed = parsePilotQuery('Show earliest direct flight from Mumbai to Bangalore and how long it takes');
  assert.equal(parsed.origin, 'BOM');
  assert.equal(parsed.destination, 'BLR');
  assert.equal(parsed.filterHints.earliest, true);
  assert.equal(parsed.filterHints.directOnly, true);
  assert.equal(parsed.filterHints.durationFocus, true);
});

test('preserves multi-turn conversation context across follow-up questions', () => {
  const turn1 = parsePilotQuery('Find flights from Tirupati to Hyderabad');
  assert.equal(turn1.origin, 'TIR');
  assert.equal(turn1.destination, 'HYD');
  assert.equal(turn1.mapAction?.type, 'show_route');

  const turn2 = parsePilotQuery('Which airlines operate this route?', turn1.updatedContext);
  assert.equal(turn2.origin, 'TIR');
  assert.equal(turn2.destination, 'HYD');
  assert.equal(turn2.isAirlineInfo, true);
  assert.equal(turn2.usedContextCarryOver, true);

  const turn3 = parsePilotQuery('What is the weather in Hyderabad?', turn2.updatedContext);
  assert.equal(turn3.airportCode, 'HYD');
  assert.equal(turn3.isWeatherQuery, true);
  assert.deepEqual(turn3.weatherAirportCodes, ['HYD']);
  // Route stays preserved in context
  assert.equal(turn3.updatedContext.lastOrigin, 'TIR');
  assert.equal(turn3.updatedContext.lastDestination, 'HYD');

  const turn4 = parsePilotQuery('Is it suitable for flying?', turn3.updatedContext);
  assert.equal(turn4.isSuitabilityQuery, true);
  assert.equal(turn4.airportCode, 'HYD');

  const turn5 = parsePilotQuery('Show me the aircraft.', turn4.updatedContext);
  assert.equal(turn5.origin, 'TIR');
  assert.equal(turn5.destination, 'HYD');
  assert.equal(turn5.mapAction?.type, 'show_route');
});

test('detects live aircraft tracking region and 3-month historical requests', () => {
  const live = parsePilotQuery('Show me all aircraft flying over Hyderabad');
  assert.equal(live.isLiveTrackingQuery, true);
  assert.equal(live.airportCode, 'HYD');
  assert.equal(live.mapAction?.type, 'focus_region');
  assert.equal(live.mapAction?.mapMode, 'india');

  const hist = parsePilotQuery('Show me the last three months of flights from Tirupati to Hyderabad.');
  assert.equal(hist.isHistoricalQuery, true);
  assert.equal(hist.origin, 'TIR');
  assert.equal(hist.destination, 'HYD');
  assert.equal(hist.isFlightSearch, false);
});

test('detects international routes, airline mentions, and flight numbers', () => {
  const intl = parsePilotQuery('Show flights from Hyderabad to London');
  assert.equal(intl.mapAction?.mapMode, 'world');

  const airline = extractAirlineMention('Tell me about Emirates fleet and routes');
  assert.equal(airline?.id, 'emirates');
  assert.equal(airline?.code, 'EK');

  assert.equal(extractFlightNumber('Where is EK 201 currently?'), 'EK 201');
  assert.equal(extractFlightNumber('Status of 6E5042'), '6E 5042');
});

test('evaluates aviation weather suitability without overclaiming confirmed disruptions', () => {
  const clear = evaluateAviationWeatherNote({
    windSpeedKmh: 12,
    visibilityKm: 10,
    rainProbabilityPercent: 10,
    condition: 'Clear Sky',
    alerts: [],
  });
  assert.equal(clear.level, 'nominal');

  const windy = evaluateAviationWeatherNote({
    windSpeedKmh: 45,
    visibilityKm: 1.5,
    rainProbabilityPercent: 75,
    condition: 'Thunderstorm',
    alerts: ['Thunderstorm & Ramp Lightning Alert'],
  });
  assert.equal(windy.level, 'advisory');
  assert.match(windy.summary, /do not confirm a flight disruption/i);
});

test('picks appropriate anime pilot expression for assistant states', () => {
  assert.equal(pickPilotExpression({ hasWeatherAlert: true }), 'warning');
  assert.equal(pickPilotExpression({ isHistoricalUnavailable: true }), 'surprised');
  assert.equal(pickPilotExpression({ isLiveTrackingEmpty: true }), 'thinking');
  assert.equal(pickPilotExpression({ hasRouteResults: true }), 'happy');
  assert.equal(pickPilotExpression({}), 'neutral');
});
