import { registerPlugin } from '@capacitor/core';

export interface ContactPermissionResult {
  contacts: 'granted' | 'denied' | 'prompt';
}

export interface NativeContact {
  name: { display: string };
  emails: { address: string }[];
  phones: { number: string }[];
}

export interface GetContactsResult {
  contacts: NativeContact[];
}

export interface NativeContactsPlugin {
  requestPermissions(): Promise<ContactPermissionResult>;
  getContacts(options: {
    projection: { name: boolean; emails: boolean; phones: boolean };
  }): Promise<GetContactsResult>;
}

export const NativeContacts = registerPlugin<NativeContactsPlugin>('NativeContacts');
