export interface Organizacion {
  nombre: string;
  clientId: string;
  clientSecret: string;
  host?: string;
  region?: string;
}

export const ORGANIZACIONES: Organizacion[] = [
  {
    nombre: 'Claro7',
    clientId: '9741d6a1-6f7e-4075-858d-af95998e12d1',
    clientSecret: 'reMoCNOlb9fQrftxnBd1sc3mL15e6aM9ALAgD9auj2w',
    host: 'login.mypurecloud.com',
    region: 'US East (Virginia)'
  },
  {
    nombre: 'Claro8',
    clientId: '5021af30-5741-49f8-845a-1200bcb5c946',
    clientSecret: 'KXQXRRPaocBZjB-Vm2s645YnsV3zKEKyJ11YBRsIbEQ',
    host: 'login.sae1.pure.cloud.com',
    region: 'South America (São Paulo)'
  },
  {
    nombre: 'Contactar',
    clientId: '819b10b9-793a-4945-88d5-abae0fb31e88',
    clientSecret: 'G19C__8uzhkKE_jp6pKjHdWzCpIC6-I9RnrD0H0vp9EF9LUQ8Ctlm9EFZnw',
    host: 'login.usw2.pure.cloud.com',
    region: 'US West (Oregon)'
  },
  {
    nombre: 'Axa Colpatria',
    clientId: '5887ac1a-fa5f-42fe-93bf-83055abd0600',
    clientSecret: 'KqghoIGrvNtg3DTYHq3PbookfaH_1_Kam2_Ig7000M',
    host: 'login.mypurecloud.com',
    region: 'US East (Virginia)'
  },
  {
    nombre: 'Constructora Colpatria',
    clientId: 'cda07999-8b2a-4e06-b9d5-152b98c790f7',
    clientSecret: '0PNKSX3r9ZU1Rjvi_JmTMxdzvwNdKCVOXB2SWcy9hd0',
    host: 'login.mypurecloud.com',
    region: 'US East (Virginia)'
  },
  {
    nombre: 'Intercommerce S.A.',
    clientId: '35cee237-85f4-4824-a8db-274d7b3023f8',
    clientSecret: 'Y-kTY2L_ZnWOwU0-5w0DIKdc5bxYEd0-qwWheaufs4w',
    host: 'login.mypurecloud.com',
    region: 'US East (Virginia)'
  },
  {
    nombre: 'Cresa',
    clientId: '858760f6-2ecc-4b1a-97fa-6013a4fdf8c1',
    clientSecret: 'G43C__B0RDFeowXbozjQtfXwnww7eqylu4vOZMubP1Zf3VLOA2YGYjPHwUj4',
    host: 'login.sae1.pure.cloud.com',
    region: 'South America (São Paulo)'
  }
];