
package com.uttambakery.backend.service;

import com.uttambakery.backend.dto.CreateIncomeRequest;
import com.uttambakery.backend.entity.Delivery;
import com.uttambakery.backend.entity.Income;
import com.uttambakery.backend.repository.DeliveryRepository;
import com.uttambakery.backend.repository.IncomeRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class IncomeService {

    private final IncomeRepository incomeRepository;
    private final DeliveryRepository deliveryRepository;

    public IncomeService(
            IncomeRepository incomeRepository,
            DeliveryRepository deliveryRepository) {

        this.incomeRepository = incomeRepository;
        this.deliveryRepository = deliveryRepository;
    }

    // CREATE INCOME
    @Transactional
    public Income createIncome(CreateIncomeRequest request) {

        // Find delivery
        Delivery delivery = deliveryRepository
                .findById(request.deliveryId())
                .orElseThrow(() ->
                        new RuntimeException("Delivery not found"));

        // Prevent duplicate income
        if (incomeRepository.existsByDeliveryId(delivery.getId())) {
            throw new RuntimeException(
                    "Income already created for this delivery");
        }

        // Validate cost price
        BigDecimal costPrice = request.costPricePerBox();

        if (costPrice == null || costPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new RuntimeException("Invalid cost price");
        }

        if (delivery.getRate() == null ||
                delivery.getBoxes() == null ||
                delivery.getBoxes() <= 0) {
            throw new RuntimeException("Invalid delivery details");
        }

        // Selling rate from Delivery
        BigDecimal sellingRate =
                BigDecimal.valueOf(delivery.getRate());

        BigDecimal boxes =
                BigDecimal.valueOf(delivery.getBoxes());

        // Calculate revenue
        BigDecimal totalRevenue =
                sellingRate.multiply(boxes);

        // Calculate total cost
        BigDecimal totalCost =
                costPrice.multiply(boxes);

        // Calculate profit
        BigDecimal profit =
                totalRevenue.subtract(totalCost);

        // Save Income
        Income income = new Income();

        income.setDelivery(delivery);
        income.setSellingRatePerBox(sellingRate);
        income.setCostPricePerBox(costPrice);
        income.setBoxes(delivery.getBoxes());

        income.setTotalRevenue(
                totalRevenue.setScale(2, RoundingMode.HALF_UP));

        income.setTotalCost(
                totalCost.setScale(2, RoundingMode.HALF_UP));

        income.setProfit(
                profit.setScale(2, RoundingMode.HALF_UP));

        return incomeRepository.save(income);
    }

    // SHOW ALL INCOME
    public List<Income> getAllIncome() {
        return incomeRepository.findAllByOrderByCreatedAtDesc();
    }

    // SHOW INCOME BY ID
    public Income getIncomeById(Long id) {
        return incomeRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Income not found"));
    }

    // DELETE INCOME
    public void deleteIncome(Long id) {

        Income income = getIncomeById(id);

        incomeRepository.delete(income);
    }
}
