import math

def min_rows_needed(road_width, car_width, bike_width,
                    cnt_cars, cnt_buses, cnt_bikes):
    """
    Packs vehicles to minimize rows with this order:
    1) Place buses side-by-side; each bus occupies TWO rows (same horizontal slots in both rows).
       In each such bus-pair of rows, fill remaining width in EACH row with cars first, then bikes.
    2) After buses are done, place remaining cars in new rows; fill each such row's leftover with bikes.
    3) Finally, place any remaining bikes in rows of bikes.

    Returns:
        int: minimum number of rows needed.
    """
    if car_width <= 0 or bike_width <= 0 or road_width <= 0:
        raise ValueError("Widths must be positive.")
    if car_width > road_width:
        raise ValueError("car/bus width cannot exceed road width.")
    if bike_width > road_width:
        # bikes can't fit at all; they would each require its own impossible row
        raise ValueError("bike width cannot exceed road width.")

    rows = 0

    # ---- 1) BUS PAIRS (two rows per pair) ----
    buses_per_row = road_width // car_width
    if cnt_buses > 0 and buses_per_row == 0:
        raise ValueError("Bus cannot fit in road width.")

    remaining_buses = cnt_buses
    while remaining_buses > 0:
        # Start a new pair of rows
        rows += 2

        # Put as many buses as possible side-by-side in this pair
        placed_buses = min(remaining_buses, buses_per_row)
        remaining_buses -= placed_buses

        leftover_width = road_width - placed_buses * car_width

        # In EACH of the two rows: fill leftover with cars first, then bikes
        for _ in range(2):
            # Cars first
            cars_fit = min(cnt_cars, leftover_width // car_width)
            cnt_cars -= cars_fit
            after_cars_leftover = leftover_width - cars_fit * car_width

            # Then bikes
            bikes_fit = min(cnt_bikes, after_cars_leftover // bike_width)
            cnt_bikes -= bikes_fit
            # (no change to leftover_width needed further)

    # ---- 2) CAR ROWS (single rows), fill leftover with bikes ----
    if cnt_cars > 0:
        cars_per_row = road_width // car_width
        if cars_per_row == 0:
            raise ValueError("Car cannot fit in road width.")

        while cnt_cars > 0:
            # Fill row with cars
            placed_cars = min(cnt_cars, cars_per_row)
            cnt_cars -= placed_cars

            # Fill leftover space in this row with bikes
            leftover = road_width - placed_cars * car_width
            bikes_fit = min(cnt_bikes, leftover // bike_width)
            cnt_bikes -= bikes_fit

            rows += 1

    # ---- 3) BIKE-ONLY ROWS ----
    if cnt_bikes > 0:
        bikes_per_row = road_width // bike_width
        if bikes_per_row == 0:
            raise ValueError("Bike cannot fit in road width.")
        rows += math.ceil(cnt_bikes / bikes_per_row)

    return rows
