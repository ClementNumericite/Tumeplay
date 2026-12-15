import { type CollectionBeforeValidateHook, ValidationError } from "payload";

export const MIN_PASSWORD_LENGTH = 12;

export const enforcePasswordPolicy: CollectionBeforeValidateHook = ({ collection, data, req }) => {
  const password: unknown = data?.password;
  if (typeof password === "string" && password.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError(
      {
        collection: collection.slug,
        errors: [
          {
            path: "password",
            message: `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`,
          },
        ],
        req,
      },
      req.t,
    );
  }
  return data;
};
