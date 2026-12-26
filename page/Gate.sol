// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

library Gate {
    error GateStaysShut(uint256 until);

    function pass(uint256 until) internal view {
        if (block.timestamp < until) revert GateStaysShut(until);
    }
}
