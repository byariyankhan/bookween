import { createAuthClient } from "better-auth/react";
import {
  emailOTPClient,
  inferAdditionalFields,
} from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields({
      user: {
        dateOfBirth: {
          type: "date",
          required: true,
        },
        gender: {
          type: "string",
          required: true,
        },
      },
    }),
    emailOTPClient(),
  ],
});
