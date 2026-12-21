// The city someone is browsing (server side). Kept in a cookie, so switching cities needs no account change.
import { cookies } from "next/headers";
import { CITIES, CITY_COOKIE, cityOrDefault, type City, type CityId } from "./cities";

export async function currentCityId(): Promise<CityId> {
  return cityOrDefault((await cookies()).get(CITY_COOKIE)?.value);
}

export async function currentCity(): Promise<City> {
  return CITIES[await currentCityId()];
}
