"""Sequence-level splitting so images from one leaf series stay in one split."""

import random


def split_sequences(sequence_ids: list[str], test_size: float = 0.2, seed: int = 42) -> tuple[set[str], set[str]]:
    """Split unique sequence ids. Every id is entirely in train or entirely in test."""
    unique = sorted(set(sequence_ids))
    if len(unique) < 2:
        raise ValueError("At least two sequences are required for a leakage-free split.")
    if not 0 < test_size < 1:
        raise ValueError("test_size must be between 0 and 1.")
    shuffled = unique[:]
    random.Random(seed).shuffle(shuffled)
    test_count = max(1, int(round(len(unique) * test_size)))
    test_count = min(test_count, len(unique) - 1)
    test_ids = set(shuffled[:test_count])
    train_ids = set(shuffled[test_count:])
    assert_no_sequence_leakage(train_ids, test_ids)
    return train_ids, test_ids


def assert_no_sequence_leakage(train_ids: set[str], test_ids: set[str]) -> None:
    """Raise when any sequence id appears in both splits."""
    overlap = set(train_ids) & set(test_ids)
    if overlap:
        raise ValueError(f"Sequence leakage detected for: {sorted(overlap)}")


def assign_split(sequence_id: str, train_ids: set[str], test_ids: set[str]) -> str:
    """Return train or test for one sequence id."""
    if sequence_id in train_ids and sequence_id in test_ids:
        raise ValueError(f"Sequence {sequence_id} is in both splits.")
    if sequence_id in train_ids:
        return "train"
    if sequence_id in test_ids:
        return "test"
    raise ValueError(f"Sequence {sequence_id} is not in either split.")
