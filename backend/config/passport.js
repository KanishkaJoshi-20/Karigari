import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/user.js";
import { createOAuthStateStore } from "./oauthStateStore.js";

export const configurePassport = () => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return;
  passport.use(
    new GoogleStrategy(
      {
        store: createOAuthStateStore(),
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || "/api/auth/google/callback",
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const emailEntry = profile.emails?.find((entry) => entry.verified === true);
          const email = (emailEntry?.value || (profile._json?.email_verified === true ? profile._json.email : ""))?.toLowerCase();
          if (!email || !profile.id) return done(null, false);

          let user = await User.findOne({ googleId: profile.id });
          if (!user && await User.exists({ email })) {
            return done(new Error("Please use the sign-in method already linked to this account."));
          }
          if (!user) {
            const picture =
              profile.photos && profile.photos.length > 0
                ? profile.photos[0].value
                : null;

            user = await User.create({
              name: profile.displayName || email.split("@")[0],
              email,
              googleId: profile.id,
              oauthProvider: "google",
              profilePicture: picture,
              password: null,
              isAdmin: false,
            });
          }

          return done(null, user);
        } catch (error) {
          return done(error, null);
        }
      }
    )
  );
};