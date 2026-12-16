import { profileService } from "./profile.service.js";

// Public facade (spec section 5.1): other modules read schedule preferences only through here
export const profileFacade = {
  getSchedulePreferences: profileService.getSchedulePreferences,
};
