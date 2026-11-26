// How a login ID looks to people versus how it is stored (the website has the same file).
//   People see and type:    rahul@spice-route
//   Stored in the database: rahul@spice-route.as426studios.com
const SUFFIX = ".as426studios.com";

export function shortLogin(login: string): string {
  const l = String(login || "");
  return l.toLowerCase().endsWith(SUFFIX) ? l.slice(0, l.length - SUFFIX.length) : l;
}
