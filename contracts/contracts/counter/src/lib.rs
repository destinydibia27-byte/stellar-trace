#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, symbol_short, Address, Env, Symbol,
};

const ADMIN: Symbol = symbol_short!("ADMIN");
const COUNT: Symbol = symbol_short!("COUNT");
const MAX: u32 = 100;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    LimitExceeded = 1,
}

#[contractevent]
pub struct Incremented {
    pub count: u32,
}

#[contract]
pub struct Counter;

#[contractimpl]
impl Counter {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&ADMIN, &admin);
    }

    pub fn increment(env: Env, by: u32) -> Result<u32, Error> {
        let current: u32 = env.storage().instance().get(&COUNT).unwrap_or(0);
        let count = current.saturating_add(by);
        if count > MAX {
            return Err(Error::LimitExceeded);
        }
        env.storage().instance().set(&COUNT, &count);
        Incremented { count }.publish(&env);
        Ok(count)
    }

    pub fn reset(env: Env) {
        let admin: Address = env.storage().instance().get(&ADMIN).unwrap();
        admin.require_auth();
        env.storage().instance().set(&COUNT, &0u32);
    }
}

mod test;
