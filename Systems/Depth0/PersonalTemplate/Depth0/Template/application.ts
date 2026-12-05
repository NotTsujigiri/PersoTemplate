import type {ApplicationTemplate,ApplicationTemplateContext} from '@broccoli/default-template/application-contract';
import type {NavigationContext} from '@broccoli/default-template/navigation';
import {createUserChannels,parsePersonalProfileSnapshot,type PersonalTemplateOptions} from './channels.js';
import {createApplicationTemplate as createDefaultTemplate} from '@broccoli/default-template/application/source';

export function createApplicationTemplate(context:ApplicationTemplateContext):ApplicationTemplate {
 let revision:string|undefined;
 const options:PersonalTemplateOptions<NavigationContext>={...context,personalInformation:{
  read:async()=>{const result=await context.service.invokeOperation({operationId:'personal-vault.read',inputs:{}});const snapshot=parsePersonalProfileSnapshot(result.outputs['result']);revision=snapshot.revision;return snapshot.values;},
  save:async values=>{if(!revision)throw Error('Read personal information before saving.');const result=await context.service.invokeOperation({operationId:'personal-vault.save',inputs:{profile:values,expectedRevision:revision}});revision=parsePersonalProfileSnapshot(result.outputs['result']).revision;},
 }};
 return {...createDefaultTemplate(context),userChannels:createUserChannels(options)};
}
