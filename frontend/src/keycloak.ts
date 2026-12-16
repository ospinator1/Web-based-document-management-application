import Keycloak from 'keycloak-js';

const keycloak = new Keycloak({
  url: 'http://localhost:8090',
  realm: 'ispm',
  clientId: 'ispm-frontend',
});

export default keycloak;