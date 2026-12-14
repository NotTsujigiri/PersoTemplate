import type { ApplicationTemplate, ApplicationTemplateContext } from "@broccoli/default-template/application-contract";
import type { NavigationContext } from "@broccoli/default-template/navigation";
import { createApplicationTemplate as createDefaultTemplate } from "@broccoli/default-template/application";
import { createUserChannels, type PersonalTemplateOptions } from "../../Impl/Template/channels.ts";
import { parsePersonalProfileSnapshot } from "./profile-values.ts";

/** Build the personal browser template: default buildspace navigation plus personal information channels. */
export function createApplicationTemplate(context: ApplicationTemplateContext): ApplicationTemplate {
  let revision: string | undefined;
  const options: PersonalTemplateOptions<NavigationContext> = {
    ...context,
    personalInformation: {
      read: async () => {
        const result = await context.service.invokeOperation({ operationId: "personal-vault.read", inputs: {} });
        const snapshot = parsePersonalProfileSnapshot(result.outputs["result"]);
        revision = snapshot.revision;
        return snapshot.values;
      },
      save: async (values) => {
        if (!revision) throw Error("Read personal information before saving.");
        const result = await context.service.invokeOperation({
          operationId: "personal-vault.save",
          inputs: { profile: values, expectedRevision: revision },
        });
        revision = parsePersonalProfileSnapshot(result.outputs["result"]).revision;
      },
    },
  };
  return { ...createDefaultTemplate(context), userChannels: createUserChannels(options) };
}
