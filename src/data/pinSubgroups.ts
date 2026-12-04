/**
 * Sub-groups for the big pin sections of OsmAnd's style (Other amenities has
 * over 200 types), so the advanced Pins card can show them in smaller,
 * familiar groups. Hand-made: each rule lists tags as `key=value`,
 * `key=*` (any value of the key) or `=value` (the value under any key).
 * A type goes in the first sub-group that matches; the rest go in "Other".
 */
import type { PinType } from './pins';

type Rules = readonly (readonly [title: string, tags: readonly string[]])[];

const OTHER = 'Other';

const rules: Readonly<Record<string, Rules>> = {
  'other-amenities': [
    ['Money & banking', ['=atm', '=payment_terminal', '=payment_centre', '=money_transfer', '=money_lender', '=bank', '=bureau_de_change', '=mobile_money_agent']],
    ['Government & community', ['office=diplomatic', 'office=government', '=townhall', '=courthouse', '=public_building', '=community_centre', '=social_centre', '=conference_centre', '=research_institute', '=ranger_station', '=prison']],
    ['Education & libraries', ['=kindergarten', '=school', '=prep_school', '=music_school', '=language_school', '=driving_school', '=driver_training', '=training', 'amenity=college', 'amenity=university', '=library', '=childcare', '=mobile_library', '=toy_library', '=public_bookcase']],
    ['Post & phones', ['=telephone', '=post_box', '=letter_box', '=post_office', '=parcel_locker', '=internet_cafe', '=photo_booth']],
    ['Water, toilets & waste', ['=water_well', '=water_point', '=water_tap', '=fountain', '=toilets', '=shower', '=dressing_room', '=lavoir', '=waste_basket', '=waste_disposal', '=recycling', '=waste_transfer_station', 'landuse=landfill', '=grit_bin']],
    ['Religion', ['=place_of_worship', '=monastery']],
    ['Famous landmarks', ['special_poi=*']],
    ['Animals', ['=watering_place', '=animal_shelter', '=animal_keeping', '=hunting_stand', '=feeding_place', '=dovecote', '=beehive']],
    ['Clubs', ['club=*']],
    ['Offices', ['office=*', 'shop=estate_agent', '=coworking_space', '=studio']],
    ['Adult & gambling', ['=brothel', '=love_hotel', '=gambling', '=amusement_arcade', '=adult_gaming_centre']],
    ['Towers, power & industry', ['power=*', 'military=*', 'pipeline=*', 'building=tower', 'man_made=*', 'railway=buffer_stop']],
  ],
  shops: [
    ['Food & drink', ['=bakery', '=beverages', '=butcher', '=cheese', '=chocolate', '=coffee', 'shop=confectionery', '=convenience', '=dairy', '=deli', '=farm', '=frozen_food', '=greengrocer', '=health_food', '=honey', '=nuts', '=pastry', '=rice', '=seafood', '=spices', '=supermarket', '=tea', 'shop=water', '=alcohol']],
    ['Markets & general stores', ['=department_store', '=mall', '=general', '=variety_store', '=kiosk', '=country_store', '=marketplace', '=vending_machine', '=wholesale', '=trade', '=second_hand', 'shop=charity', '=outpost']],
    ['Clothes, fashion & beauty', ['=bag', '=boutique', '=clothes', '=shoes', '=jewelry', '=watches', '=leather', '=fabric', '=sewing', '=wool', '=baby_goods', '=beauty', '=cosmetics', '=perfumery', '=hairdresser', '=hairdresser_supply', '=tattoo']],
    ['Health', ['=chemist', '=hearing_aids', '=herbalist', '=medical_supply', '=optician', '=nutrition_supplements']],
    ['Home & garden', ['=appliance', '=bathroom_furnishing', '=bed', '=candles', '=carpet', '=curtain', 'shop=doors', '=flooring', '=furniture', '=furnace', '=fireplace', '=garden_centre', 'shop=glaziery', '=houseware', '=interior_decoration', '=kitchen', '=lighting', '=paint', '=tiles', '=window_blind', '=florist', '=doityourself', '=hardware', 'shop=electrical', '=energy', '=gas', '=groundskeeping', 'shop=locksmith', '=pest_control', 'shop=security', '=tool_hire', '=vacuum_cleaner', '=frame']],
    ['Electronics & phones', ['=computer', 'shop=electronics', '=hifi', '=mobile_phone', 'shop=telecommunication', '=camera', 'shop=photo', '=printer_ink', '=radiotechnics', '=video', '=video_games']],
    ['Vehicles', ['=car_repair', '=car_parts', '=tyres', 'shop=car', '=motorcycle', '=motorcycle_parts', '=motorcycle_repair', 'shop=bicycle', 'shop=boat', 'shop=fuel']],
    ['Sports & outdoors', ['=dive', 'shop=fishing', 'shop=free_flying', 'shop=hunting', '=outdoor', 'shop=scuba_diving', '=skate', '=sports', '=water_sports', '=weapons']],
    ['Books, hobbies & gifts', ['=antiques', 'shop=art', '=books', '=collector', 'shop=craft', '=games', '=gift', '=model', 'shop=music', '=musical_instrument', '=newsagent', '=party', '=stationery', '=toys', '=trophy', '=pyrotechnics', 'shop=pottery']],
    ['Pets & farm', ['=pet', '=pet_grooming', '=agrarian']],
    ['Services', ['=dry_cleaning', '=laundry', '=shoe_repair', '=copyshop', '=photo_studio', '=travel_agency', '=funeral_directors', '=pawnbroker', '=lottery', '=ticket']],
    ['Crafts & trades', ['craft=*']],
  ],
  'sport-leisure': [
    ['Playgrounds', ['leisure=playground', 'playground=*']],
    ['Golf', ['golf=*', 'sport=golf', 'sport=disc_golf', 'sport=golf_pin', '=golf_course', '=miniature_golf']],
    ['Water sports', ['sport=swimming', 'sport=sailing', 'sport=diving', '=dive_centre', 'sport=scuba_diving', '=canoe', '=surfing', '=rowing', '=water_polo', '=water_ski', '=wakeboarding', '=cliff_diving', '=water_slide', '=water_park', 'leisure=fishing']],
    ['Winter & ice', ['=ice_skating', '=skiing', '=ice_hockey', '=bandy', '=bobsleigh', '=biathlon', '=curling', '=toboggan', '=ice_rink']],
    ['Fitness & martial arts', ['=dojo', '=judo', '=aikido', '=jiu-jitsu', '=karate', '=kickboxing', '=sumo', '=taekwondo', '=boxing', '=wrestling', '=fencing', '=yoga', '=pilates', '=fitness', '=crossfit', '=fitness_centre', '=fitness_station', '=sauna', '=public_bath', '=tanning_salon', 'leisure=dance']],
    ['Wheels, air & motor', ['sport=motor', 'sport=free_flying', '=hang_gliding', '=model_aerodrome', '=ultralight_aviation', '=rc_car', '=speedway', '=bmx', 'sport=cycling', '=base', '=skateboard', '=roller_skating']],
    ['Riding & animals', ['=horse_riding', '=equestrian', '=dog_park', '=dog_agility', '=dog_racing', '=bird_hide']],
    ['Venues', ['=stadium', '=sports_centre', '=sports_hall', '=bowling_alley', '=escape_game', '=bandstand', '=music_venue', '=trampoline_park']],
    ['Ball, team & other sports', ['sport=*']],
  ],
  'tourism-entertainment': [
    ['Sightseeing & outdoors', ['=viewpoint', '=information', 'tourism=attraction', '=trailhead', '=picnic_site', '=picnic_table', '=firepit', '=beach', '=beach_resort', '=trail_riding_station']],
    ['Museums & culture', ['=museum', '=gallery', '=artwork', '=arts_centre', '=theatre', '=cinema', '=planetarium', '=geoglyph', '=zoo', '=aquarium']],
    ['Amusement parks & rides', ['=theme_park', 'attraction=*']],
    ['Nightlife', ['=casino', '=nightclub', '=stripclub']],
    ['History & geology', ['historic=*', 'building=pyramid', 'geological=*']],
  ],
  'traffic-transportation': [
    ['Roads & crossings', ['=traffic_signals', '=mini_roundabout', '=turning_circle', '=crossing', 'traffic_calming=*', '=speed_camera', '=passing_place', '=toll_gantry', 'noexit=*', 'highway=steps', 'ladder=*', '=via_ferrata', 'mountain_pass=*', '=weighbridge']],
    ['Cars, fuel & parking', ['highway=services', '=fuel', '=charging_station', '=car_pooling', '=car_rental', '=car_sharing', '=vehicle_inspection', '=taxi', '=parking', '=motorcycle_parking', '=parking_space']],
    ['Bicycles', ['=bicycle_rental', '=bicycle_parking']],
    ['Boats & harbours', ['=marina', '=boat_sharing', '=boat_storage', '=boat_rental', '=slipway', 'waterway=dock', '=lighthouse', 'harbour=*', '=lock_gate', '=ferry_terminal']],
    ['Public transport & air', ['=bus_station', 'public_transport=*', '=subway_entrance', 'abandoned:railway=*', 'aeroway=*', 'abandoned:aeroway=*']],
  ],
};

function matches(id: string, tag: string): boolean {
  const eq = id.indexOf('=');
  const [key, value] = [id.slice(0, eq), id.slice(eq + 1)];
  if (tag.startsWith('=')) return value === tag.slice(1);
  if (tag.endsWith('=*')) return key === tag.slice(0, -2);
  return id === tag;
}

/**
 * [types] of the section [category] split into its sub-groups, in rule
 * order, then "Other". A section without rules is one untitled group.
 */
export function subgroupsOf(category: string, types: readonly PinType[]): [title: string, types: PinType[]][] {
  const r = rules[category];
  if (!r) return [['', [...types]]];
  const groups = new Map<string, PinType[]>([...r.map(([t]) => [t, []] as [string, PinType[]]), [OTHER, []]]);
  for (const type of types) {
    const hit = r.find(([, tags]) => tags.some((tag) => matches(type.id, tag)));
    groups.get(hit ? hit[0] : OTHER)!.push(type);
  }
  return [...groups].filter(([, list]) => list.length > 0);
}

/** Sections with sub-groups, for tests. */
export const sectionsWithSubgroups = Object.keys(rules);
