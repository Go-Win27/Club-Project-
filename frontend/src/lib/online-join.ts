import { publicApi } from "@/lib/api";

/**
 * Ask the API for the meeting link (marks attendance) and open it.
 * The blank tab is opened synchronously inside the click so mobile browsers
 * don't treat it as a popup; it's closed again if the API refuses.
 */
export async function openOnlineSession(ticketCode: string) {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const res = await publicApi.joinOnline(ticketCode);
    if (tab) tab.location.replace(res.data.url);
    else window.location.assign(res.data.url);
    return res.data;
  } catch (err) {
    tab?.close();
    throw err;
  }
}
