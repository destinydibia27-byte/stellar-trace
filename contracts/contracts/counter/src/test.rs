#![cfg(test)]
use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env};

#[test]
fn increments_and_rejects_over_limit() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let client = CounterClient::new(&env, &env.register(Counter, (admin,)));
    assert_eq!(client.increment(&5), 5);
    assert_eq!(client.try_increment(&100), Err(Ok(Error::LimitExceeded)));
}

#[test]
fn reset_requires_admin_auth() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let client = CounterClient::new(&env, &env.register(Counter, (admin,)));
    assert!(client.try_reset().is_err());
}
