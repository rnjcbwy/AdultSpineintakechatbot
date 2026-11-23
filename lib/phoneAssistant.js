// The office's phone assistant: the intake by phone offered on the welcome
// screen ("Rather do this by phone?", components/PhoneOffer.js) and the call
// offered after Submit ("Would you like to tell your doctor more in your own
// words?", components/ElaborateOffer.js).
//
// Off since 2026-11-22: the phone assistant is not available at this time, so
// the form does not offer it and app/api/journey makes no new calling codes.
// A code someone already holds still opens app/continue.
//
// To offer it again, set this to true and deploy both adult sites.
export const PHONE_ASSISTANT_AVAILABLE = false;
